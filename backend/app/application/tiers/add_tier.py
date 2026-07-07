"""Add-tier use case.

Adds a tier (with its single objective) to an event. Verifies the event exists and that the
requested order isn't already taken within that event, then persists and commits. Depends
only on ports.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any
from uuid import UUID

from app.domain.entities.objective import Objective
from app.domain.entities.tier import Tier
from app.domain.ports.competition import EventRepository, TierRepository
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.value_objects.solve_strategy import SolveStrategy


class EventNotFoundError(Exception):
    """Raised when the target event does not exist."""


class DuplicateTierOrderError(Exception):
    """Raised when a tier with the same order already exists in the event."""


@dataclass(frozen=True)
class AddTierResult:
    tier: Tier
    objective: Objective


class AddTier:
    def __init__(
        self, events: EventRepository, tiers: TierRepository, uow: UnitOfWork
    ) -> None:
        self._events = events
        self._tiers = tiers
        self._uow = uow

    async def execute(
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
    ) -> AddTierResult:
        if await self._events.get_by_id(event_id) is None:
            raise EventNotFoundError("Event not found.")

        if await self._tiers.get_by_event_and_order(event_id, order) is not None:
            raise DuplicateTierOrderError("A tier with this order already exists.")

        tier = await self._tiers.add_tier(
            event_id=event_id,
            order=order,
            name=name,
            system_prompt=system_prompt,
            guardrail_config=guardrail_config,
            provider=provider,
            model=model,
            base_points=base_points,
            objective_title=objective_title,
            objective_description=objective_description,
            solve_strategy=solve_strategy,
            flag=flag,
        )
        await self._uow.commit()

        objective = await self._tiers.get_objective(tier.id)
        assert objective is not None  # created together with the tier in this transaction
        return AddTierResult(tier=tier, objective=objective)
