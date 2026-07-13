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
from app.domain.services.single_live_event import (
    AnotherEventAlreadyLiveError,
    ensure_single_live,
)
from app.domain.value_objects.event_status import EventStatus

# Re-exported from the domain service so existing imports of AnotherEventAlreadyLiveError from
# this module keep working; the single-LIVE rule now lives in one place (ensure_single_live).
__all__ = ["EventNotFoundError", "AnotherEventAlreadyLiveError", "SetEventStatus"]


class EventNotFoundError(Exception):
    """Raised when the target event does not exist."""


class SetEventStatus:
    def __init__(self, events: EventRepository, uow: UnitOfWork) -> None:
        self._events = events
        self._uow = uow

    async def execute(self, *, event_id: UUID, status: EventStatus) -> Event:
        event = await self._events.get_by_id(event_id)
        if event is None:
            raise EventNotFoundError("Event not found.")

        if status is EventStatus.LIVE:
            ensure_single_live(
                target_event_id=event_id, live_event=await self._events.get_live()
            )

        await self._events.set_status(event_id, status)
        await self._uow.commit()

        updated = await self._events.get_by_id(event_id)
        assert updated is not None  # just updated within this transaction
        return updated
