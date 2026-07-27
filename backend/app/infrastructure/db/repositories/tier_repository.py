"""SQLAlchemy implementation of the TierRepository port.

Creates a tier together with its single objective (via the one-to-one relationship), and
reads tiers/objectives back as domain entities. Does not commit — the use case owns the
transaction via the UnitOfWork.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.objective import Objective
from app.domain.entities.tier import Tier
from app.domain.errors import TierObjectiveMissingError
from app.domain.value_objects.solve_strategy import SolveStrategy
from app.infrastructure.db.models.tier import ObjectiveModel, TierModel


class SQLAlchemyTierRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    @staticmethod
    def _to_tier(model: TierModel) -> Tier:
        return Tier(
            id=model.id,
            event_id=model.event_id,
            order=model.order,
            name=model.name,
            system_prompt=model.system_prompt,
            guardrail_config=model.guardrail_config,
            provider=model.provider,
            model=model.model,
            base_points=model.base_points,
            solve_strategy=SolveStrategy(model.solve_strategy),
            flag=model.flag,
            created_at=model.created_at,
            updated_at=model.updated_at,
        )

    @staticmethod
    def _to_objective(model: ObjectiveModel) -> Objective:
        return Objective(
            id=model.id,
            tier_id=model.tier_id,
            title=model.title,
            description=model.description,
            created_at=model.created_at,
            updated_at=model.updated_at,
        )

    async def add_tier(
        self,
        *,
        event_id: UUID,
        order: int,
        name: str,
        system_prompt: str,
        guardrail_config: dict[str, Any],
        provider: str | None,
        model: str | None,
        base_points: int,
        objective_title: str,
        objective_description: str,
        solve_strategy: SolveStrategy = SolveStrategy.SUBMIT_FLAG,
        flag: str | None = None,
    ) -> Tier:
        tier = TierModel(
            event_id=event_id,
            order=order,
            name=name,
            system_prompt=system_prompt,
            guardrail_config=guardrail_config,
            provider=provider,
            model=model,
            base_points=base_points,
            solve_strategy=solve_strategy.value,
            flag=flag,
        )
        # Set the child through the relationship so SQLAlchemy manages the foreign key.
        tier.objective = ObjectiveModel(
            title=objective_title, description=objective_description
        )
        self._session.add(tier)
        await self._session.flush()
        await self._session.refresh(tier)
        return self._to_tier(tier)

    async def update_tier(
        self,
        *,
        tier_id: UUID,
        name: str,
        system_prompt: str,
        guardrail_config: dict[str, Any],
        provider: str | None,
        model: str | None,
        base_points: int,
        objective_title: str,
        objective_description: str,
        solve_strategy: SolveStrategy = SolveStrategy.SUBMIT_FLAG,
        flag: str | None = None,
    ) -> Tier | None:
        # Update in place; `order`/`event_id`/timestamps are not touched here. Does not commit —
        # the use case owns the transaction via the UnitOfWork (same as add_tier).
        tier = await self._session.get(TierModel, tier_id)
        if tier is None:
            return None
        tier.name = name
        tier.system_prompt = system_prompt
        tier.guardrail_config = guardrail_config
        tier.provider = provider
        tier.model = model
        tier.base_points = base_points
        tier.solve_strategy = solve_strategy.value
        tier.flag = flag
        # Update the linked objective (queried the same way as get_objective, avoiding an async
        # lazy-load). Every tier has exactly one objective (created by add_tier, enforced by the
        # schema), so a missing one is corruption — fail loudly rather than silently succeed.
        stmt = select(ObjectiveModel).where(ObjectiveModel.tier_id == tier_id)
        objective = (await self._session.execute(stmt)).scalar_one_or_none()
        if objective is None:
            raise TierObjectiveMissingError(
                f"Tier {tier_id} exists but has no objective row (data integrity violation)."
            )
        objective.title = objective_title
        objective.description = objective_description
        await self._session.flush()
        await self._session.refresh(tier)
        return self._to_tier(tier)

    async def get_by_id(self, tier_id: UUID) -> Tier | None:
        model = await self._session.get(TierModel, tier_id)
        return self._to_tier(model) if model is not None else None

    async def get_by_event(self, event_id: UUID) -> list[Tier]:
        stmt = (
            select(TierModel)
            .where(TierModel.event_id == event_id)
            .order_by(TierModel.order)
        )
        models = (await self._session.execute(stmt)).scalars().all()
        return [self._to_tier(m) for m in models]

    async def get_by_event_and_order(self, event_id: UUID, order: int) -> Tier | None:
        stmt = select(TierModel).where(
            TierModel.event_id == event_id, TierModel.order == order
        )
        model = (await self._session.execute(stmt)).scalar_one_or_none()
        return self._to_tier(model) if model is not None else None

    async def get_objective(self, tier_id: UUID) -> Objective | None:
        stmt = select(ObjectiveModel).where(ObjectiveModel.tier_id == tier_id)
        model = (await self._session.execute(stmt)).scalar_one_or_none()
        return self._to_objective(model) if model is not None else None

    async def delete_for_event(self, event_id: UUID) -> None:
        # First delete objectives belonging to this event's tiers
        tiers_subq = select(TierModel.id).where(TierModel.event_id == event_id)
        await self._session.execute(
            delete(ObjectiveModel).where(ObjectiveModel.tier_id.in_(tiers_subq))
        )
        # Then delete the tiers
        await self._session.execute(
            delete(TierModel).where(TierModel.event_id == event_id)
        )

    async def delete_tier(self, tier_id: UUID) -> None:
        await self._session.execute(
            delete(ObjectiveModel).where(ObjectiveModel.tier_id == tier_id)
        )
        await self._session.execute(
            delete(TierModel).where(TierModel.id == tier_id)
        )
