from dataclasses import dataclass
from uuid import UUID

from app.application.tiers.update_hint import HintNotFoundError
from app.domain.ports.competition import HintRepository, HintRevealRepository
from app.domain.ports.unit_of_work import UnitOfWork


@dataclass
class DeleteHint:
    """Use case to delete a hint and all its associated reveals."""

    hints: HintRepository
    reveals: HintRevealRepository
    uow: UnitOfWork

    async def execute(self, hint_id: UUID) -> None:
        """Deletes a hint and its associated hint reveals.
        
        Args:
            hint_id: The ID of the hint to delete.
            
        Raises:
            HintNotFoundError: If the hint does not exist.
        """
        hint = await self.hints.get_by_id(hint_id)
        if hint is None:
            raise HintNotFoundError(f"Hint {hint_id} not found.")

        # Cascading: Delete reveals associated with this hint first
        await self.reveals.delete_for_hint(hint_id)
        
        # Finally delete the hint itself
        await self.hints.delete_hint(hint_id)
        
        await self.uow.commit()
