"""Port for storing and reading achievement badges (ADR-0015)."""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime
from typing import Protocol
from uuid import UUID

from app.domain.entities.badge import ParticipantBadge
from app.domain.value_objects.badge import BadgeCode


class BadgeRepository(Protocol):
    async def award(
        self,
        *,
        participation_id: UUID,
        tier_id: UUID,
        codes: Iterable[BadgeCode],
        awarded_at: datetime,
    ) -> list[BadgeCode]:
        """Store the badges the player does not hold yet; return the ones newly stored.
        Does not commit."""
        ...

    async def list_for_participation(self, participation_id: UUID) -> list[ParticipantBadge]:
        """The player's badges in award order."""
        ...
