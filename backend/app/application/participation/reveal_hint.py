"""Reveal-hint use case (participant).

Reveals a hint for the current participant. Enforces: a live event exists, the participant
is enrolled, the tier belongs to the live event and is unlocked for them, and the hint
belongs to that tier. Recording the reveal is idempotent — revealing the same hint again
returns the text without creating a second record. Commits via the UnitOfWork only when a
new reveal is recorded.
"""

from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID

from app.application.participation.errors import (
    HintLockedError,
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


@dataclass(frozen=True)
class RevealHintResult:
    """Gameplay outcome of revealing a hint.

    Wraps the revealed Hint entity and provides gameplay awareness:
    whether it was already revealed, the penalty points applied on this operation,
    and a human-readable gameplay message.
    """
    hint: Hint
    already_revealed: bool = False
    penalty_applied: int = 0
    message: str = ""

    @property
    def id(self) -> UUID:
        return self.hint.id

    @property
    def tier_id(self) -> UUID:
        return self.hint.tier_id

    @property
    def order(self) -> int:
        return self.hint.order

    @property
    def text(self) -> str:
        return self.hint.text

    @property
    def penalty_points(self) -> int:
        return self.hint.penalty_points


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

    async def execute(self, *, user_id: UUID, tier_id: UUID, hint_id: UUID) -> RevealHintResult:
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

        revealed_ids = {
            r.hint_id for r in await self._reveals.list_for_participation(participation.id)
        }

        # Idempotent: re-revealing an already-revealed hint returns its text, no error, no write, no additional penalty.
        if hint.id in revealed_ids:
            return RevealHintResult(
                hint=hint,
                already_revealed=True,
                penalty_applied=0,
                message="Hint already revealed. No additional penalty applied.",
            )

        # Sequential gate: every hint of this tier with a LOWER order must already be revealed.
        # Compared by order (not contiguous numbering), so gaps in `order` are handled correctly.
        for other in await self._hints.list_for_tier(tier_id):
            if other.order < hint.order and other.id not in revealed_ids:
                raise HintLockedError("Reveal the previous hint first.")

        await self._reveals.reveal(participation_id=participation.id, hint_id=hint_id)
        await self._uow.commit()

        return RevealHintResult(
            hint=hint,
            already_revealed=False,
            penalty_applied=hint.penalty_points,
            message=f"Hint revealed successfully. Penalty applied: {hint.penalty_points} points.",
        )

