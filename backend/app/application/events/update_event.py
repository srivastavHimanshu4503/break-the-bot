"""Update-event use case.

Updates an existing event's editable fields — name, starts_at, ends_at, story — and commits.
Status/active-ended state, restart, tiers, and participants are NOT touched here; those remain
separate actions. Mirrors CreateEvent's normalization (trim the name; blank story -> None) and
owns the transaction (one commit). Depends only on ports.
"""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from app.application.events.set_event_status import EventNotFoundError
from app.domain.entities.event import Event
from app.domain.ports.competition import EventRepository
from app.domain.ports.unit_of_work import UnitOfWork


class UpdateEvent:
    def __init__(self, events: EventRepository, uow: UnitOfWork) -> None:
        self._events = events
        self._uow = uow

    async def execute(
        self,
        *,
        event_id: UUID,
        name: str,
        starts_at: datetime | None = None,
        ends_at: datetime | None = None,
        story: str | None = None,
    ) -> Event:
        normalized_story = story.strip() if story and story.strip() else None
        event = await self._events.update(
            event_id=event_id,
            name=name.strip(),
            starts_at=starts_at,
            ends_at=ends_at,
            story=normalized_story,
        )
        if event is None:
            raise EventNotFoundError("Event not found.")
        await self._uow.commit()
        return event
