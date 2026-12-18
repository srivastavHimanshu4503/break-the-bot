"""SQLAlchemy implementation of the TierStatsRepository port (read model).

Four grouped queries per event (reach, chat activity, solves with prompts and hints before
the solve) combined in Python. Every count covers archived conversations too, matching how
badges count prompts (ADR-0015). Read-only.
"""

from __future__ import annotations

from statistics import median
from uuid import UUID

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.value_objects.message_role import MessageRole
from app.domain.value_objects.tier_stats import TierStats
from app.infrastructure.db.models.conversation import ConversationModel, MessageModel
from app.infrastructure.db.models.hint import HintModel, HintRevealModel
from app.infrastructure.db.models.participation import ParticipationModel
from app.infrastructure.db.models.tier import TierModel
from app.infrastructure.db.models.tier_completion import TierCompletionModel


class SQLAlchemyTierStatsRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def for_event(self, event_id: UUID) -> list[TierStats]:
        tiers = (
            await self._session.execute(
                select(TierModel.id, TierModel.order, TierModel.name)
                .where(TierModel.event_id == event_id)
                .order_by(TierModel.order)
            )
        ).all()
        if not tiers:
            return []

        unlocked = (
            await self._session.scalars(
                select(ParticipationModel.current_unlocked_tier).where(
                    ParticipationModel.event_id == event_id
                )
            )
        ).all()

        is_user = MessageModel.role == MessageRole.USER
        activity = {
            row.tier_id: row
            for row in (
                await self._session.execute(
                    select(
                        ConversationModel.tier_id,
                        func.count().filter(is_user).label("prompts"),
                        func.count(func.distinct(ConversationModel.participation_id))
                        .filter(is_user)
                        .label("players"),
                        func.count().filter(MessageModel.guardrail.like("input%")).label("input_blocks"),
                        func.count().filter(MessageModel.guardrail.like("output%")).label("output_blocks"),
                    )
                    .join(MessageModel, MessageModel.conversation_id == ConversationModel.id)
                    .join(ParticipationModel, ParticipationModel.id == ConversationModel.participation_id)
                    .where(ParticipationModel.event_id == event_id)
                    .group_by(ConversationModel.tier_id)
                )
            ).all()
        }

        # For each solve: the player's prompts to that tier up to the solve, and the hints of
        # that tier they revealed up to the solve.
        prompts_before = (
            select(func.count())
            .select_from(MessageModel)
            .join(ConversationModel, ConversationModel.id == MessageModel.conversation_id)
            .where(
                ConversationModel.participation_id == TierCompletionModel.participation_id,
                ConversationModel.tier_id == TierCompletionModel.tier_id,
                is_user,
                MessageModel.created_at <= TierCompletionModel.solved_at,
            )
            .scalar_subquery()
        )
        hints_before = (
            select(func.count())
            .select_from(HintRevealModel)
            .join(HintModel, HintModel.id == HintRevealModel.hint_id)
            .where(
                and_(
                    HintRevealModel.participation_id == TierCompletionModel.participation_id,
                    HintModel.tier_id == TierCompletionModel.tier_id,
                    HintRevealModel.revealed_at <= TierCompletionModel.solved_at,
                )
            )
            .scalar_subquery()
        )
        solves: dict[UUID, list[tuple[int, int]]] = {}
        for row in (
            await self._session.execute(
                select(
                    TierCompletionModel.tier_id,
                    prompts_before.label("prompts"),
                    hints_before.label("hints"),
                )
                .join(ParticipationModel, ParticipationModel.id == TierCompletionModel.participation_id)
                .where(ParticipationModel.event_id == event_id)
            )
        ).all():
            solves.setdefault(row.tier_id, []).append((int(row.prompts), int(row.hints)))

        stats: list[TierStats] = []
        for tier in tiers:
            act = activity.get(tier.id)
            solved = solves.get(tier.id, [])
            stats.append(
                TierStats(
                    tier_id=tier.id,
                    tier_order=tier.order,
                    tier_name=tier.name,
                    players_reached=sum(1 for u in unlocked if u >= tier.order),
                    players_attempted=int(act.players) if act else 0,
                    solves=len(solved),
                    prompts=int(act.prompts) if act else 0,
                    input_blocks=int(act.input_blocks) if act else 0,
                    output_blocks=int(act.output_blocks) if act else 0,
                    median_prompts_to_solve=float(median(p for p, _ in solved)) if solved else None,
                    average_hints_used=sum(h for _, h in solved) / len(solved) if solved else None,
                )
            )
        return stats
