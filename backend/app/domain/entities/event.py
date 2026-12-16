"""Event domain entity.

A competition instance. Everything else (tiers, participations) is scoped to an event
(ADR-0003). `starts_at`/`ends_at` are stored for information but are NOT enforced as a
countdown in the MVP. `story` is an optional plain-text mission briefing shown to participants
before gameplay; when absent, participants go straight into the first tier.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any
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
    # Experience document (ADR-0014): base pack id plus overrides, or None for the default
    # pack. Display data validated at the API boundary; the domain treats it as opaque.
    experience: dict[str, Any] | None = None

    @property
    def is_live(self) -> bool:
        return self.status is EventStatus.LIVE
