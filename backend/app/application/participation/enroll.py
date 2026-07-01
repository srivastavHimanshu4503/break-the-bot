"""Enroll-in-event use case.

Enrolls the current user in the single LIVE event, creating a Participation with
current_unlocked_tier = 1. Rejects if there is no live event or the user is already
enrolled. Commits via the UnitOfWork. Depends only on ports.
"""

from __future__ import annotations

from app.application.participation.errors import AlreadyEnrolledError, NoLiveEventError
from app.domain.entities.participation import Participation
from app.domain.ports.competition import EventRepository, ParticipationRepository
from app.domain.ports.unit_of_work import UnitOfWork
from uuid import UUID


class EnrollInEvent:
    def __init__(
        self,
        events: EventRepository,
        participations: ParticipationRepository,
        uow: UnitOfWork,
    ) -> None:
        self._events = events
        self._participations = participations
        self._uow = uow

    async def execute(self, *, user_id: UUID) -> Participation:
        event = await self._events.get_live()
        if event is None:
            raise NoLiveEventError("There is no live event to enter.")

        existing = await self._participations.get_for_user_and_event(user_id, event.id)
        if existing is not None:
            raise AlreadyEnrolledError("You are already enrolled in this event.")

        participation = await self._participations.create(
            user_id=user_id, event_id=event.id
        )
        await self._uow.commit()
        return participation
