"""Tier statistics repository port (read model, admin only). Read-only, owns no transaction."""

from __future__ import annotations

from typing import Protocol
from uuid import UUID

from app.domain.value_objects.tier_stats import TierStats


class TierStatsRepository(Protocol):
    async def for_event(self, event_id: UUID) -> list[TierStats]:
        """One row per tier of the event, in tier order, including tiers nobody played."""
        ...
