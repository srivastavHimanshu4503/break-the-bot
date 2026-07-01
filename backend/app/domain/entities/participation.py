"""Participation domain entity.

A user's enrollment in an event (ADR-0003): unique per (user, event). It also carries the
participant's progression as a single `current_unlocked_tier` integer (hard sequential
gating — a participant may only access tiers at or below this value). It starts at 1 on
enrollment. Advancing it requires completing a tier, which requires validation — introduced
in a later milestone; in this milestone it stays at 1.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass
class Participation:
    id: UUID
    user_id: UUID
    event_id: UUID
    current_unlocked_tier: int
    enrolled_at: datetime | None = None

    def is_tier_unlocked(self, tier_order: int) -> bool:
        """A tier is accessible only if its order is at or below the unlocked tier."""
        return tier_order <= self.current_unlocked_tier
