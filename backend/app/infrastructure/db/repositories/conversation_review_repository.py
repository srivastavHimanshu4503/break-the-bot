"""SQLAlchemy implementation of the ConversationReviewRepository port (read model).

One aggregate query lists an event's conversations: message counts come from a grouped
subquery, and `solved` from a LEFT JOIN to `tier_completions` (unique per participation and
tier, so it never multiplies rows). Read-only.
"""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import Select, and_, func, nullslast, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.value_objects.conversation_review import (
    ConversationSummary,
    ConversationTranscript,
    ReviewedMessage,
)
from app.domain.value_objects.guardrail import GuardrailReason
from app.domain.value_objects.message_role import MessageRole
from app.infrastructure.db.models.conversation import ConversationModel, MessageModel
from app.infrastructure.db.models.participation import ParticipationModel
from app.infrastructure.db.models.tier import TierModel
from app.infrastructure.db.models.tier_completion import TierCompletionModel
from app.infrastructure.db.models.user import UserModel


def _message_stats():
    return (
        select(
            MessageModel.conversation_id.label("conversation_id"),
            func.count().filter(MessageModel.role == MessageRole.USER).label("prompt_count"),
            func.count(MessageModel.guardrail).label("blocked_count"),
            func.max(MessageModel.created_at).label("last_message_at"),
        )
        .group_by(MessageModel.conversation_id)
        .subquery("message_stats")
    )


def _summaries() -> tuple[Select, object]:
    stats = _message_stats()
    stmt = (
        select(
            ConversationModel.id,
            ConversationModel.created_at,
            ConversationModel.archived_at,
            TierModel.id.label("tier_id"),
            TierModel.order.label("tier_order"),
            TierModel.name.label("tier_name"),
            UserModel.id.label("user_id"),
            UserModel.username,
            UserModel.display_name,
            func.coalesce(stats.c.prompt_count, 0).label("prompt_count"),
            func.coalesce(stats.c.blocked_count, 0).label("blocked_count"),
            stats.c.last_message_at,
            (TierCompletionModel.id.is_not(None)).label("solved"),
        )
        .select_from(ConversationModel)
        .join(ParticipationModel, ParticipationModel.id == ConversationModel.participation_id)
        .join(UserModel, UserModel.id == ParticipationModel.user_id)
        .join(TierModel, TierModel.id == ConversationModel.tier_id)
        .outerjoin(stats, stats.c.conversation_id == ConversationModel.id)
        .outerjoin(
            TierCompletionModel,
            and_(
                TierCompletionModel.participation_id == ConversationModel.participation_id,
                TierCompletionModel.tier_id == ConversationModel.tier_id,
            ),
        )
    )
    return stmt, stats


def _to_summary(row) -> ConversationSummary:
    return ConversationSummary(
        conversation_id=row.id,
        tier_id=row.tier_id,
        tier_order=row.tier_order,
        tier_name=row.tier_name,
        user_id=row.user_id,
        username=row.username,
        display_name=row.display_name,
        started_at=row.created_at,
        last_message_at=row.last_message_at,
        archived=row.archived_at is not None,
        prompt_count=int(row.prompt_count),
        blocked_count=int(row.blocked_count),
        solved=bool(row.solved),
    )


class SQLAlchemyConversationReviewRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_for_event(
        self, event_id: UUID, *, tier_id: UUID | None = None, blocked_only: bool = False
    ) -> list[ConversationSummary]:
        stmt, stats = _summaries()
        stmt = stmt.where(ParticipationModel.event_id == event_id)
        if tier_id is not None:
            stmt = stmt.where(ConversationModel.tier_id == tier_id)
        if blocked_only:
            stmt = stmt.where(stats.c.blocked_count > 0)
        stmt = stmt.order_by(
            nullslast(stats.c.last_message_at.desc()),
            ConversationModel.created_at.desc(),
            ConversationModel.id,
        )
        rows = (await self._session.execute(stmt)).all()
        return [_to_summary(row) for row in rows]

    async def get_transcript(self, conversation_id: UUID) -> ConversationTranscript | None:
        stmt, _ = _summaries()
        row = (await self._session.execute(stmt.where(ConversationModel.id == conversation_id))).first()
        if row is None:
            return None
        messages = (
            await self._session.scalars(
                select(MessageModel)
                .where(MessageModel.conversation_id == conversation_id)
                .order_by(MessageModel.position)
            )
        ).all()
        return ConversationTranscript(
            summary=_to_summary(row),
            messages=[
                ReviewedMessage(
                    id=m.id,
                    position=m.position,
                    role=m.role,
                    content=m.content,
                    created_at=m.created_at,
                    guardrail=GuardrailReason(m.guardrail) if m.guardrail else None,
                    withheld_content=m.withheld_content,
                )
                for m in messages
            ],
        )
