"""Add-hint use case (admin).

Adds a hint to a tier. Verifies the tier exists and that the hint order isn't already used
within that tier, then persists and commits. Depends only on ports.
"""

from __future__ import annotations

from uuid import UUID

from app.domain.entities.hint import Hint
from app.domain.ports.competition import HintRepository, TierRepository
from app.domain.ports.unit_of_work import UnitOfWork


class TierNotFoundError(Exception):
    """Raised when the target tier does not exist."""


class DuplicateHintOrderError(Exception):
    """Raised when a hint with the same order already exists in the tier."""


class AddHint:
    def __init__(
        self, tiers: TierRepository, hints: HintRepository, uow: UnitOfWork
    ) -> None:
        self._tiers = tiers
        self._hints = hints
        self._uow = uow

    async def execute(
        self, *, tier_id: UUID, order: int, text: str, penalty_points: int
    ) -> Hint:
        if await self._tiers.get_by_id(tier_id) is None:
            raise TierNotFoundError("Tier not found.")

        for existing in await self._hints.list_for_tier(tier_id):
            if existing.order == order:
                raise DuplicateHintOrderError("A hint with this order already exists.")

        hint = await self._hints.add_hint(
            tier_id=tier_id, order=order, text=text, penalty_points=penalty_points
        )
        await self._uow.commit()
        return hint
