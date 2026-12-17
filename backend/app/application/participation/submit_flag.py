"""SubmitFlag use case — the deterministic CTF solve trigger (ADR-0011).

Flow:
  resolve live event + participation + tier -> gate (enrolled + unlocked) ->
  compare `submitted_flag.strip() == tier.flag` ->
  if already solved, report `already_solved` with the comparison result (never re-awards) ->
  on a first match, delegate awarding to CompleteTier.

This use case performs VALIDATION ONLY. It contains no scoring or unlock logic — awarding is
owned entirely by CompleteTier. The comparison is an intentional, plain deterministic equality
check (no matcher, validation service, or strategy hierarchy).

Note: a tier with `flag = None` (e.g. not yet configured) compares against None and returns
`correct = False`, so it cannot be solved by submission until an admin sets a flag. Every
active tier is expected to have a valid flag.
"""

from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID

from app.application.completion.complete_tier import CompleteTier
from app.domain.ports.badges import BadgeRepository
from app.domain.value_objects.badge import BadgeCode
from app.application.participation.errors import (
    NoLiveEventError,
    NotEnrolledError,
    TierLockedError,
    TierNotFoundError,
)
from app.domain.ports.competition import (
    EventRepository,
    ParticipationRepository,
    TierCompletionRepository,
    TierRepository,
)


@dataclass(frozen=True)
class SubmitFlagResult:
    correct: bool
    already_solved: bool
    # Points awarded by THIS submission. None when the flag was wrong or the tier was already
    # solved (no new score is granted on resubmission).
    awarded_points: int | None
    # Badges THIS solve earned (ADR-0015); empty for wrong flags and resubmissions.
    badges_awarded: tuple[BadgeCode, ...] = ()


class SubmitFlag:
    def __init__(
        self,
        events: EventRepository,
        participations: ParticipationRepository,
        tiers: TierRepository,
        completions: TierCompletionRepository,
        complete_tier: CompleteTier,
        badges: BadgeRepository,
    ) -> None:
        self._events = events
        self._participations = participations
        self._tiers = tiers
        self._completions = completions
        self._complete_tier = complete_tier
        self._badges = badges

    async def execute(self, *, user_id: UUID, order: int, submitted_flag: str) -> SubmitFlagResult:
        # Resolve live event, participation, tier; enforce gating (same rules as chat).
        event = await self._events.get_live()
        if event is None:
            raise NoLiveEventError("There is no live event.")
        participation = await self._participations.get_for_user_and_event(user_id, event.id)
        if participation is None:
            raise NotEnrolledError("You are not enrolled in the current event.")
        tier = await self._tiers.get_by_event_and_order(event.id, order)
        if tier is None:
            raise TierNotFoundError("Tier not found in the current event.")
        if not participation.is_tier_unlocked(tier.order):
            raise TierLockedError("This tier is locked.")

        # Already solved? Never re-award, but still validate the flag so a wrong guess is
        # reported as wrong (correct=False) instead of looking like a success.
        existing = await self._completions.get_for_participation_and_tier(
            participation.id, tier.id
        )
        matches = submitted_flag.strip() == tier.flag
        if existing is not None:
            return SubmitFlagResult(correct=matches, already_solved=True, awarded_points=None)

        # Deterministic comparison. `tier.flag` may be None (transitional legacy tiers) -> no match.
        if not matches:
            return SubmitFlagResult(correct=False, already_solved=False, awarded_points=None)

        # Correct flag: delegate awarding (score, completion, unlock, commit) to CompleteTier.
        completion = await self._complete_tier.execute(participation=participation, tier=tier)
        # Badges are earned once each, so those tied to this tier were earned by this solve.
        earned = tuple(
            badge.code
            for badge in await self._badges.list_for_participation(participation.id)
            if badge.tier_id == tier.id
        )
        return SubmitFlagResult(
            correct=True,
            already_solved=False,
            awarded_points=completion.awarded_points,
            badges_awarded=earned,
        )
