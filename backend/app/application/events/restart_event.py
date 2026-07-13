"""Restart-event use case (admin).

Resets an event's gameplay state and re-opens it for play, in a SINGLE atomic transaction.
The same event, tiers, hints, objectives, flags, and configuration are kept — only runtime
progress is cleared. Participant lifecycle is completely independent: Restart never creates or
deletes participations and never touches users, credentials, or OTPs.

The "only one LIVE event" rule is enforced by the shared `ensure_single_live` helper (the one
authoritative implementation, also used by SetEventStatus) — it is NOT re-implemented here.
All SQL lives in the Phase-1 repository methods; this use case only orchestrates them and owns
the transaction (one commit).
"""

from __future__ import annotations

from uuid import UUID

from app.application.events.set_event_status import EventNotFoundError
from app.domain.entities.event import Event
from app.domain.ports.chat import ConversationRepository
from app.domain.ports.competition import (
    EventRepository,
    HintRevealRepository,
    ParticipationRepository,
    TierCompletionRepository,
)
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.services.single_live_event import ensure_single_live
from app.domain.value_objects.event_status import EventStatus


class CannotRestartDraftEventError(Exception):
    """Raised when restarting a DRAFT event — there is no gameplay to reset; activate it."""


class RestartEvent:
    def __init__(
        self,
        events: EventRepository,
        participations: ParticipationRepository,
        completions: TierCompletionRepository,
        conversations: ConversationRepository,
        reveals: HintRevealRepository,
        uow: UnitOfWork,
    ) -> None:
        self._events = events
        self._participations = participations
        self._completions = completions
        self._conversations = conversations
        self._reveals = reveals
        self._uow = uow

    async def execute(self, *, event_id: UUID) -> Event:
        # 1-2. Resolve; unknown event is a normal not-found.
        event = await self._events.get_by_id(event_id)
        if event is None:
            raise EventNotFoundError("Event not found.")

        # 3. A DRAFT event has no gameplay to reset — reject (the admin should Activate instead).
        if event.status is EventStatus.DRAFT:
            raise CannotRestartDraftEventError(
                "A draft event cannot be restarted; activate it instead."
            )

        # 4. Single authoritative single-LIVE rule (Restart re-opens the event LIVE).
        ensure_single_live(
            target_event_id=event_id, live_event=await self._events.get_live()
        )

        # 5. Clear gameplay state in FK-safe order. delete_for_event on conversations removes
        # messages before conversations; hint reveals and completions are independent children.
        await self._conversations.delete_for_event(event_id)
        await self._reveals.delete_for_event(event_id)
        await self._completions.delete_for_event(event_id)

        # 6. Reset progress only — participation rows are kept (no participant lifecycle changes).
        await self._participations.reset_progress_for_event(event_id)

        # 7. Re-open the event for play.
        await self._events.set_status(event_id, EventStatus.LIVE)

        # 8. Exactly one commit — resets + status change are one atomic transaction.
        await self._uow.commit()

        # 9. Return the updated event.
        updated = await self._events.get_by_id(event_id)
        assert updated is not None  # just updated within this transaction
        return updated
