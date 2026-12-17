"""SQLAlchemy implementation of the TierCompletionRepository port.

Operates on the request-scoped session; does not commit (the use case owns the transaction).
"""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.tier_completion import TierCompletion
from app.infrastructure.db.models.participation import ParticipationModel
from app.infrastructure.db.models.tier_completion import TierCompletionModel


class SQLAlchemyTierCompletionRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    @staticmethod
    def _to_entity(model: TierCompletionModel) -> TierCompletion:
        return TierCompletion(
            id=model.id,
            participation_id=model.participation_id,
            tier_id=model.tier_id,
            solved_at=model.solved_at,
            base_points=model.base_points,
            penalty_points=model.penalty_points,
            awarded_points=model.awarded_points,
            created_at=model.created_at,
        )

    async def list_for_participation(self, participation_id: UUID) -> list[TierCompletion]:
        stmt = (
            select(TierCompletionModel)
            .where(TierCompletionModel.participation_id == participation_id)
            .order_by(TierCompletionModel.solved_at)
        )
        return [self._to_entity(m) for m in (await self._session.execute(stmt)).scalars().all()]

    async def count_for_tier(self, tier_id: UUID) -> int:
        stmt = select(func.count()).select_from(TierCompletionModel).where(
            TierCompletionModel.tier_id == tier_id
        )
        return int((await self._session.execute(stmt)).scalar_one())

    async def get_for_participation_and_tier(
        self, participation_id: UUID, tier_id: UUID
    ) -> TierCompletion | None:
        stmt = select(TierCompletionModel).where(
            TierCompletionModel.participation_id == participation_id,
            TierCompletionModel.tier_id == tier_id,
        )
        model = (await self._session.execute(stmt)).scalar_one_or_none()
        return self._to_entity(model) if model is not None else None

    async def total_awarded_points(self, participation_id: UUID) -> int:
        stmt = select(func.coalesce(func.sum(TierCompletionModel.awarded_points), 0)).where(
            TierCompletionModel.participation_id == participation_id
        )
        return int((await self._session.execute(stmt)).scalar_one())

    async def create(
        self,
        *,
        participation_id: UUID,
        tier_id: UUID,
        solved_at: datetime,
        base_points: int,
        penalty_points: int,
        awarded_points: int,
    ) -> TierCompletion:
        model = TierCompletionModel(
            participation_id=participation_id,
            tier_id=tier_id,
            solved_at=solved_at,
            base_points=base_points,
            penalty_points=penalty_points,
            awarded_points=awarded_points,
        )
        self._session.add(model)
        await self._session.flush()
        await self._session.refresh(model)
        return self._to_entity(model)

    async def delete_for_event(self, event_id: UUID) -> None:
        # Scope by the event's participations only, so no other event's data is touched.
        # Does not commit — the use case owns the transaction.
        participation_ids = select(ParticipationModel.id).where(
            ParticipationModel.event_id == event_id
        )
        await self._session.execute(
            delete(TierCompletionModel).where(
                TierCompletionModel.participation_id.in_(participation_ids)
            )
        )

    async def delete_for_tier(self, tier_id: UUID) -> None:
        await self._session.execute(
            delete(TierCompletionModel).where(TierCompletionModel.tier_id == tier_id)
        )
