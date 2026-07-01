"""Reveal-hint use case (participant).

Reveals a hint for the current participant. Enforces: a live event exists, the participant
is enrolled, the tier belongs to the live event and is unlocked for them, and the hint
belongs to that tier. Recording the reveal is idempotent — revealing the same hint again
returns the text without creating a second record. Commits via the UnitOfWork only when a
new reveal is recorded.
"""

from __future__ import annotations

from uuid import UUID

from app.application.participation.errors import (
    HintNotFoundError,
    NoLiveEventError,
    NotEnrolledError,
    TierLockedError,
    TierNotFoundError,
)
from app.domain.entities.hint import Hint
from app.domain.ports.competition import (
    EventRepository,
    HintRepository,
    HintRevealRepository,
    ParticipationRepository,
    TierRepository,
)
from app.domain.ports.unit_of_work import UnitOfWork


class RevealHint:
    def __init__(
        self,
        events: EventRepository,
        participations: ParticipationRepository,
        tiers: TierRepository,
        hints: HintRepository,
        reveals: HintRevealRepository,
        uow: UnitOfWork,
    ) -> None:
        self._events = events
        self._participations = participations
        self._tiers = tiers
        self._hints = hints
        self._reveals = reveals
        self._uow = uow

    async def execute(self, *, user_id: UUID, tier_id: UUID, hint_id: UUID) -> Hint:
        event = await self._events.get_live()
        if event is None:
            raise NoLiveEventError("There is no live event.")

        participation = await self._participations.get_for_user_and_event(
            user_id, event.id
        )
        if participation is None:
            raise NotEnrolledError("You are not enrolled in the current event.")

        tier = await self._tiers.get_by_id(tier_id)
        if tier is None or tier.event_id != event.id:
            raise TierNotFoundError("Tier not found in the current event.")

        if not participation.is_tier_unlocked(tier.order):
            raise TierLockedError("This tier is locked.")

        hint = await self._hints.get_by_id(hint_id)
        if hint is None or hint.tier_id != tier_id:
            raise HintNotFoundError("Hint not found for this tier.")

        # Idempotent: only record (and commit) a first-time reveal.
        if not await self._reveals.is_revealed(participation.id, hint_id):
            await self._reveals.reveal(participation_id=participation.id, hint_id=hint_id)
            await self._uow.commit()

        return hint
