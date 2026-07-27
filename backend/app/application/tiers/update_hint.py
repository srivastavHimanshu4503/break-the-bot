"""Update-hint use case (admin).

Updates a hint's text and penalty points.
"""

from __future__ import annotations

from uuid import UUID

from app.domain.entities.hint import Hint
from app.domain.ports.competition import HintRepository
from app.domain.ports.unit_of_work import UnitOfWork


class HintNotFoundError(Exception):
    """Raised when the target hint does not exist."""


class UpdateHint:
    def __init__(
        self, hints: HintRepository, uow: UnitOfWork
    ) -> None:
        self._hints = hints
        self._uow = uow

    async def execute(
        self, *, hint_id: UUID, text: str, penalty_points: int
    ) -> Hint:
        hint = await self._hints.update_hint(
            hint_id=hint_id, text=text, penalty_points=penalty_points
        )
        if hint is None:
            raise HintNotFoundError("Hint not found.")
            
        await self._uow.commit()
        return hint
