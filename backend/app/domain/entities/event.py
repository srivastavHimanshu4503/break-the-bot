"""Event domain entity.

A competition instance. Everything else (tiers, participations) is scoped to an event
(ADR-0003). `starts_at`/`ends_at` are stored for information but are NOT enforced as a
countdown in the MVP. `story` is an optional plain-text mission briefing shown to participants
before gameplay; when absent, participants go straight into the first tier.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from app.domain.value_objects.event_status import EventStatus


@dataclass
class Event:
    id: UUID
    name: str
    status: EventStatus
    starts_at: datetime | None
    ends_at: datetime | None
    created_at: datetime
    updated_at: datetime
    story: str | None = None  # optional plain-text mission briefing

    @property
    def is_live(self) -> bool:
        return self.status is EventStatus.LIVE
