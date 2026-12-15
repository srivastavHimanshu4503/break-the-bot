"""Delete Event Use Case"""
from __future__ import annotations

from uuid import UUID
import logging

from app.domain.ports.competition import (
    EventRepository,
    TierRepository,
    HintRepository,
    ParticipationRepository,
    TierCompletionRepository,
    HintRevealRepository,
)
from app.domain.ports.chat import ConversationRepository
from app.domain.ports.unit_of_work import UnitOfWork
from app.application.events.set_event_status import EventNotFoundError
from app.domain.value_objects.event_status import EventStatus

logger = logging.getLogger(__name__)

class CannotDeleteLiveEventError(Exception):
    """Raised when deleting a LIVE event; it must be ended first."""


class DeleteEvent:
    """Deletes an event and all associated data from the database.

    A LIVE event cannot be deleted: one request would erase every participant's progress in
    the middle of play. The admin ends it first, which makes the deletion deliberate.
    """

    def __init__(
        self,
        uow: UnitOfWork,
        events: EventRepository,
        tiers: TierRepository,
        hints: HintRepository,
        participations: ParticipationRepository,
        completions: TierCompletionRepository,
        conversations: ConversationRepository,
        reveals: HintRevealRepository,
    ) -> None:
        self._uow = uow
        self._events = events
        self._tiers = tiers
        self._hints = hints
        self._participations = participations
        self._completions = completions
        self._conversations = conversations
        self._reveals = reveals

    async def execute(self, event_id: UUID) -> None:
        event = await self._events.get_by_id(event_id)
        if not event:
            raise EventNotFoundError(event_id)
        if event.status is EventStatus.LIVE:
            raise CannotDeleteLiveEventError("End the event before deleting it.")
        
        # Delete all child entities in FK-safe order
        await self._conversations.delete_for_event(event_id)
        await self._reveals.delete_for_event(event_id)
        await self._completions.delete_for_event(event_id)
        await self._participations.delete_for_event(event_id)
        await self._hints.delete_for_event(event_id)
        await self._tiers.delete_for_event(event_id)
        
        # Finally delete the event
        await self._events.delete(event_id)
        await self._uow.commit()
        logger.info("Deleted event %s and all associated data", event_id)
