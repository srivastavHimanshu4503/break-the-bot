"""SQLAlchemy implementations of the HintRepository and HintRevealRepository ports.

Operate on the request-scoped session; do not commit (the use case owns the transaction).
"""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.hint import Hint
from app.domain.entities.hint_reveal import HintReveal
from app.infrastructure.db.models.hint import HintModel, HintRevealModel
from app.infrastructure.db.models.participation import ParticipationModel
from app.infrastructure.db.models.tier import TierModel


class SQLAlchemyHintRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    @staticmethod
    def _to_entity(model: HintModel) -> Hint:
        return Hint(
            id=model.id,
            tier_id=model.tier_id,
            order=model.order,
            text=model.text,
            penalty_points=model.penalty_points,
            created_at=model.created_at,
        )

    async def add_hint(
        self, *, tier_id: UUID, order: int, text: str, penalty_points: int
    ) -> Hint:
        model = HintModel(
            tier_id=tier_id, order=order, text=text, penalty_points=penalty_points
        )
        self._session.add(model)
        await self._session.flush()
        await self._session.refresh(model)
        return self._to_entity(model)

    async def get_by_id(self, hint_id: UUID) -> Hint | None:
        model = await self._session.get(HintModel, hint_id)
        return self._to_entity(model) if model is not None else None

    async def update_hint(
        self, *, hint_id: UUID, text: str, penalty_points: int
    ) -> Hint | None:
        model = await self._session.get(HintModel, hint_id)
        if model is None:
            return None
        model.text = text
        model.penalty_points = penalty_points
        await self._session.flush()
        await self._session.refresh(model)
        return self._to_entity(model)

    async def list_for_tier(self, tier_id: UUID) -> list[Hint]:
        stmt = (
            select(HintModel).where(HintModel.tier_id == tier_id).order_by(HintModel.order)
        )
        models = (await self._session.execute(stmt)).scalars().all()
        return [self._to_entity(m) for m in models]

    async def delete_for_event(self, event_id: UUID) -> None:
        tiers_subq = select(TierModel.id).where(TierModel.event_id == event_id)
        await self._session.execute(
            delete(HintModel).where(HintModel.tier_id.in_(tiers_subq))
        )

    async def delete_for_tier(self, tier_id: UUID) -> None:
        await self._session.execute(
            delete(HintModel).where(HintModel.tier_id == tier_id)
        )

    async def delete_hint(self, hint_id: UUID) -> None:
        await self._session.execute(delete(HintModel).where(HintModel.id == hint_id))


class SQLAlchemyHintRevealRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    @staticmethod
    def _to_entity(model: HintRevealModel) -> HintReveal:
        return HintReveal(
            id=model.id,
            participation_id=model.participation_id,
            hint_id=model.hint_id,
            revealed_at=model.revealed_at,
        )

    async def is_revealed(self, participation_id: UUID, hint_id: UUID) -> bool:
        stmt = select(HintRevealModel.id).where(
            HintRevealModel.participation_id == participation_id,
            HintRevealModel.hint_id == hint_id,
        )
        result = await self._session.execute(stmt)
        return result.scalar() is not None

    async def reveal(self, *, participation_id: UUID, hint_id: UUID) -> HintReveal:
        # Check if already revealed
        stmt = select(HintRevealModel).where(
            HintRevealModel.participation_id == participation_id,
            HintRevealModel.hint_id == hint_id,
        )
        model = (await self._session.execute(stmt)).scalar()
        if model is None:
            model = HintRevealModel(
                participation_id=participation_id, hint_id=hint_id
            )
            self._session.add(model)
            await self._session.flush()
            await self._session.refresh(model)
        return self._to_entity(model)

    async def list_for_participation(self, participation_id: UUID) -> list[HintReveal]:
        stmt = select(HintRevealModel).where(
            HintRevealModel.participation_id == participation_id
        )
        models = (await self._session.execute(stmt)).scalars().all()
        return [self._to_entity(m) for m in models]

    async def delete_for_event(self, event_id: UUID) -> None:
        # Scope by the event's participations only. Does not commit — the use case owns the tx.
        participation_ids = select(ParticipationModel.id).where(
            ParticipationModel.event_id == event_id
        )
        await self._session.execute(
            delete(HintRevealModel).where(
                HintRevealModel.participation_id.in_(participation_ids)
            )
        )

    async def delete_for_tier(self, tier_id: UUID) -> None:
        hints_subq = select(HintModel.id).where(HintModel.tier_id == tier_id)
        await self._session.execute(
            delete(HintRevealModel).where(
                HintRevealModel.hint_id.in_(hints_subq)
            )
        )

    async def delete_for_hint(self, hint_id: UUID) -> None:
        await self._session.execute(
            delete(HintRevealModel).where(HintRevealModel.hint_id == hint_id)
        )
