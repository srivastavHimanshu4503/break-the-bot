"""Event request/response schemas."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.entities.event import Event
from app.domain.value_objects.event_status import EventStatus


class CreateEventRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    # Optional plain-text mission briefing shown before gameplay; omit or leave blank for none.
    story: str | None = None


class UpdateEventRequest(CreateEventRequest):
    """Editable fields for PUT /admin/events/{id} — same shape and validation as create
    (name required; starts_at/ends_at/story optional). Status is not editable here."""


class EventResponse(BaseModel):
    id: UUID
    name: str
    status: EventStatus
    starts_at: datetime | None
    ends_at: datetime | None
    story: str | None = None

    @classmethod
    def from_entity(cls, event: Event) -> "EventResponse":
        return cls(
            id=event.id,
            name=event.name,
            status=event.status,
            starts_at=event.starts_at,
            ends_at=event.ends_at,
            story=event.story,
        )
