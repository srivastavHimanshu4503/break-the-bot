"""ParticipantBadge entity: a badge a player earned in an event (ADR-0015)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from app.domain.value_objects.badge import BadgeCode


@dataclass(frozen=True)
class ParticipantBadge:
    id: UUID
    participation_id: UUID
    code: BadgeCode
    # The tier whose solve earned it; None if that tier was deleted later.
    tier_id: UUID | None
    awarded_at: datetime
