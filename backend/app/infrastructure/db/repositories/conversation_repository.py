"""SQLAlchemy implementation of the ConversationRepository port.

Operates on the request-scoped session; does not commit (the use case owns the transaction
via the UnitOfWork). Maps ORM models to domain entities.
"""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.conversation import Conversation
from app.domain.entities.message import Message
from app.domain.ports.chat import ConversationHistory, MessageEntry
from app.domain.value_objects.guardrail import GuardrailReason
from app.domain.value_objects.message_role import MessageRole
from app.infrastructure.db.models.conversation import ConversationModel, MessageModel
from app.infrastructure.db.models.participation import ParticipationModel


class SQLAlchemyConversationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    @staticmethod
    def _to_conversation(model: ConversationModel) -> Conversation:
        return Conversation(
            id=model.id,
            participation_id=model.participation_id,
            tier_id=model.tier_id,
            created_at=model.created_at,
            updated_at=model.updated_at,
        )

    @staticmethod
    def _to_message(model: MessageModel) -> Message:
        return Message(
            id=model.id,
            conversation_id=model.conversation_id,
            role=model.role,
            content=model.content,
            created_at=model.created_at,
            guardrail=GuardrailReason(model.guardrail) if model.guardrail else None,
            withheld_content=model.withheld_content,
        )

    async def get_by_participation_and_tier(
        self, participation_id: UUID, tier_id: UUID
    ) -> Conversation | None:
        # Only the active conversation; archived ones are kept for audit but never resumed.
        stmt = select(ConversationModel).where(
            ConversationModel.participation_id == participation_id,
            ConversationModel.tier_id == tier_id,
            ConversationModel.archived_at.is_(None),
        )
        model = (await self._session.execute(stmt)).scalar_one_or_none()
        return self._to_conversation(model) if model is not None else None

    async def get_history(
        self, participation_id: UUID, tier_id: UUID
    ) -> ConversationHistory | None:
        conv = await self.get_by_participation_and_tier(participation_id, tier_id)
        if conv is None:
            return None

        stmt = (
            select(MessageModel)
            .where(MessageModel.conversation_id == conv.id)
            .order_by(MessageModel.position)
        )
        message_models = (await self._session.execute(stmt)).scalars().all()
        entries = [
            MessageEntry(message=self._to_message(m), position=m.position)
            for m in message_models
        ]
        return ConversationHistory(conversation=conv, entries=entries)

    async def archive_active(self, participation_id: UUID, tier_id: UUID) -> bool:
        result = await self._session.execute(
            update(ConversationModel)
            .where(
                ConversationModel.participation_id == participation_id,
                ConversationModel.tier_id == tier_id,
                ConversationModel.archived_at.is_(None),
            )
            .values(archived_at=func.now())
        )
        return bool(result.rowcount)

    async def list_user_messages_for_tier(self, participation_id: UUID, tier_id: UUID) -> list[Message]:
        stmt = (
            select(MessageModel)
            .join(ConversationModel, MessageModel.conversation_id == ConversationModel.id)
            .where(
                ConversationModel.participation_id == participation_id,
                ConversationModel.tier_id == tier_id,
                MessageModel.role == MessageRole.USER,
            )
            .order_by(MessageModel.created_at, MessageModel.position)
        )
        return [self._to_message(m) for m in (await self._session.execute(stmt)).scalars().all()]

    async def create(self, *, participation_id: UUID, tier_id: UUID) -> Conversation:
        model = ConversationModel(participation_id=participation_id, tier_id=tier_id)
        self._session.add(model)
        await self._session.flush()
        await self._session.refresh(model)
        return self._to_conversation(model)

    async def add_message(
        self,
        *,
        conversation_id: UUID,
        role: MessageRole,
        content: str,
        guardrail: GuardrailReason | None = None,
        withheld_content: str | None = None,
    ) -> Message:
        # Next position = count of existing messages in this conversation (0-based),
        # giving deterministic insertion ordering regardless of timestamp precision.
        count_stmt = (
            select(func.count())
            .select_from(MessageModel)
            .where(MessageModel.conversation_id == conversation_id)
        )
        position = (await self._session.execute(count_stmt)).scalar_one()

        model = MessageModel(
            conversation_id=conversation_id,
            position=position,
            role=role,
            content=content,
            guardrail=guardrail.value if guardrail else None,
            withheld_content=withheld_content,
        )
        self._session.add(model)
        await self._session.flush()
        await self._session.refresh(model)
        return self._to_message(model)

    async def list_messages(self, conversation_id: UUID) -> list[Message]:
        stmt = (
            select(MessageModel)
            .where(MessageModel.conversation_id == conversation_id)
            .order_by(MessageModel.position)
        )
        models = (await self._session.execute(stmt)).scalars().all()
        return [self._to_message(m) for m in models]

    async def delete_for_event(self, event_id: UUID) -> None:
        # Messages cascade from conversations, so we could just delete conversations,
        # but to be perfectly explicit with SQLAlchemy without assuming CASCADE on the DB:
        participation_ids = select(ParticipationModel.id).where(
            ParticipationModel.event_id == event_id
        )
        conversations_subq = select(ConversationModel.id).where(
            ConversationModel.participation_id.in_(participation_ids)
        )
        
        await self._session.execute(
            delete(MessageModel).where(MessageModel.conversation_id.in_(conversations_subq))
        )
        await self._session.execute(
            delete(ConversationModel).where(ConversationModel.participation_id.in_(participation_ids))
        )

    async def delete_for_tier(self, tier_id: UUID) -> None:
        conversations_subq = select(ConversationModel.id).where(
            ConversationModel.tier_id == tier_id
        )
        await self._session.execute(
            delete(MessageModel).where(MessageModel.conversation_id.in_(conversations_subq))
        )
        await self._session.execute(
            delete(ConversationModel).where(ConversationModel.tier_id == tier_id)
        )
