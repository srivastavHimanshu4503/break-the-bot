"""Update-tier use case (admin).

Updates an existing tier and its objective in place. Resolves the tier, applies the new
values via the repository, and commits. Mirrors AddTier: the repository does not commit — this
use case owns the transaction — and it returns both the Tier and its Objective. Depends only on
ports. `order` and `event_id` are not editable here.

Errors:
- `TierNotFoundError` (reused from add_hint) when the tier does not exist.
- `TierObjectiveMissingError` is raised by the repository if a tier has no objective row; it is
  an internal integrity violation and is deliberately NOT caught here — it propagates.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any
from uuid import UUID

from app.application.tiers.add_hint import TierNotFoundError
from app.domain.entities.objective import Objective
from app.domain.entities.tier import Tier
from app.domain.ports.competition import TierRepository
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.value_objects.solve_strategy import SolveStrategy


@dataclass(frozen=True)
class UpdateTierResult:
    tier: Tier
    objective: Objective


class UpdateTier:
    def __init__(self, tiers: TierRepository, uow: UnitOfWork) -> None:
        self._tiers = tiers
        self._uow = uow

    async def execute(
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
    ) -> UpdateTierResult:
        # 1-2. Resolve the tier; a missing tier is a normal "not found".
        if await self._tiers.get_by_id(tier_id) is None:
            raise TierNotFoundError("Tier not found.")

        # 3. Update in place (repository does not commit). A None here means the tier was
        # deleted between the resolve and the update (race) — treat it as not found.
        tier = await self._tiers.update_tier(
            tier_id=tier_id,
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
        if tier is None:
            raise TierNotFoundError("Tier not found.")

        # 4. Commit — UpdateTier owns the transaction (exactly like AddTier).
        await self._uow.commit()

        # 5-6. Read the updated objective and return both. update_tier already guarantees the
        # objective exists (it raises TierObjectiveMissingError otherwise), so this is present.
        objective = await self._tiers.get_objective(tier.id)
        assert objective is not None  # guaranteed by update_tier's integrity check
        return UpdateTierResult(tier=tier, objective=objective)
