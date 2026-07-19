"""Create-event use case.

Creates a new event in DRAFT status and commits. Depends only on ports.
"""

from __future__ import annotations

from datetime import datetime

from app.domain.entities.event import Event
from app.domain.ports.competition import EventRepository
from app.domain.ports.unit_of_work import UnitOfWork


class CreateEvent:
    def __init__(self, events: EventRepository, uow: UnitOfWork) -> None:
        self._events = events
        self._uow = uow

    async def execute(
        self,
        *,
        name: str,
        starts_at: datetime | None = None,
        ends_at: datetime | None = None,
        story: str | None = None,
    ) -> Event:
        # Treat a blank/whitespace-only story as "no story" so it behaves exactly like an
        # event created without one.
        normalized_story = story.strip() if story and story.strip() else None
        event = await self._events.create(
            name=name.strip(),
            starts_at=starts_at,
            ends_at=ends_at,
            story=normalized_story,
        )
        await self._uow.commit()
        return event
