"""Delete Tier Use Case"""
from __future__ import annotations

from uuid import UUID
import logging

from app.domain.ports.competition import (
    TierRepository,
    HintRepository,
    TierCompletionRepository,
    HintRevealRepository,
)
from app.domain.ports.chat import ConversationRepository
from app.domain.ports.unit_of_work import UnitOfWork
from app.application.tiers.update_tier import TierNotFoundError

logger = logging.getLogger(__name__)

class DeleteTier:
    """Deletes a tier and all associated data from the database."""

    def __init__(
        self,
        uow: UnitOfWork,
        tiers: TierRepository,
        hints: HintRepository,
        completions: TierCompletionRepository,
        conversations: ConversationRepository,
        reveals: HintRevealRepository,
    ) -> None:
        self._uow = uow
        self._tiers = tiers
        self._hints = hints
        self._completions = completions
        self._conversations = conversations
        self._reveals = reveals

    async def execute(self, tier_id: UUID) -> None:
        tier = await self._tiers.get_by_id(tier_id)
        if not tier:
            raise TierNotFoundError(tier_id)
        
        # Delete all child entities in FK-safe order
        await self._conversations.delete_for_tier(tier_id)
        await self._reveals.delete_for_tier(tier_id)
        await self._completions.delete_for_tier(tier_id)
        await self._hints.delete_for_tier(tier_id)
        
        # Finally delete the tier and its objective
        await self._tiers.delete_tier(tier_id)
        await self._uow.commit()
        logger.info("Deleted tier %s and all associated data", tier_id)
