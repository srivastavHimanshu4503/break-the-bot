"""SQLAlchemy implementation of the ParticipationRepository port.

Operates on the request-scoped session; does not commit (the use case owns the
transaction). Maps ParticipationModel <-> Participation.
"""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.participation import Participation
from app.infrastructure.db.models.participation import ParticipationModel


class SQLAlchemyParticipationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    @staticmethod
    def _to_entity(model: ParticipationModel) -> Participation:
        return Participation(
            id=model.id,
            user_id=model.user_id,
            event_id=model.event_id,
            current_unlocked_tier=model.current_unlocked_tier,
            enrolled_at=model.enrolled_at,
        )

    async def get_for_user_and_event(
        self, user_id: UUID, event_id: UUID
    ) -> Participation | None:
        stmt = select(ParticipationModel).where(
            ParticipationModel.user_id == user_id,
            ParticipationModel.event_id == event_id,
        )
        model = (await self._session.execute(stmt)).scalar_one_or_none()
        return self._to_entity(model) if model is not None else None

    async def create(self, *, user_id: UUID, event_id: UUID) -> Participation:
        model = ParticipationModel(
            user_id=user_id, event_id=event_id, current_unlocked_tier=1
        )
        self._session.add(model)
        await self._session.flush()
        await self._session.refresh(model)
        return self._to_entity(model)

    async def update_unlocked_tier(
        self, participation_id: UUID, current_unlocked_tier: int
    ) -> None:
        await self._session.execute(
            update(ParticipationModel)
            .where(ParticipationModel.id == participation_id)
            .values(current_unlocked_tier=current_unlocked_tier)
        )

    async def delete_for_event(self, event_id: UUID) -> None:
        # Deletes all participation rows for the event, fully unenrolling all players.
        # Child rows (conversations, hint_reveals, tier_completions) must be deleted
        # BEFORE this method is called (FK-safe order enforced by the use case).
        await self._session.execute(
            delete(ParticipationModel)
            .where(ParticipationModel.event_id == event_id)
        )
