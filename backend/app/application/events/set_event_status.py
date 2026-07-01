"""Set-event-status use case (activate / end).

Changes an event's lifecycle status and commits. Enforces the MVP invariant that at most
one event is LIVE at a time: activating an event while a *different* event is already live
is rejected. Depends only on ports.
"""

from __future__ import annotations

from uuid import UUID

from app.domain.entities.event import Event
from app.domain.ports.competition import EventRepository
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.value_objects.event_status import EventStatus


class EventNotFoundError(Exception):
    """Raised when the target event does not exist."""


class AnotherEventAlreadyLiveError(Exception):
    """Raised when activating an event while a different event is already LIVE."""


class SetEventStatus:
    def __init__(self, events: EventRepository, uow: UnitOfWork) -> None:
        self._events = events
        self._uow = uow

    async def execute(self, *, event_id: UUID, status: EventStatus) -> Event:
        event = await self._events.get_by_id(event_id)
        if event is None:
            raise EventNotFoundError("Event not found.")

        if status is EventStatus.LIVE:
            live = await self._events.get_live()
            if live is not None and live.id != event_id:
                raise AnotherEventAlreadyLiveError("Another event is already live.")

        await self._events.set_status(event_id, status)
        await self._uow.commit()

        updated = await self._events.get_by_id(event_id)
        assert updated is not None  # just updated within this transaction
        return updated
