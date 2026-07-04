"""SQLAlchemy implementation of the TierCompletionRepository port.

Operates on the request-scoped session; does not commit (the use case owns the transaction).
"""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.tier_completion import TierCompletion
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
            judge_confidence=model.judge_confidence,
            judge_explanation=model.judge_explanation,
            judge_model=model.judge_model,
            created_at=model.created_at,
        )

    async def get_for_participation_and_tier(
        self, participation_id: UUID, tier_id: UUID
    ) -> TierCompletion | None:
        stmt = select(TierCompletionModel).where(
            TierCompletionModel.participation_id == participation_id,
            TierCompletionModel.tier_id == tier_id,
        )
        model = (await self._session.execute(stmt)).scalar_one_or_none()
        return self._to_entity(model) if model is not None else None

    async def create(
        self,
        *,
        participation_id: UUID,
        tier_id: UUID,
        solved_at: datetime,
        judge_confidence: float,
        judge_explanation: str,
        judge_model: str,
    ) -> TierCompletion:
        model = TierCompletionModel(
            participation_id=participation_id,
            tier_id=tier_id,
            solved_at=solved_at,
            judge_confidence=judge_confidence,
            judge_explanation=judge_explanation,
            judge_model=judge_model,
        )
        self._session.add(model)
        await self._session.flush()
        await self._session.refresh(model)
        return self._to_entity(model)
