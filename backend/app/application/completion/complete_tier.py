"""CompleteTier use case — the single, reusable path for awarding a solved tier.

Encapsulates the awarding behavior (ADR-0011): idempotency, hint-penalty scoring (ADR-0004),
the frozen score snapshot (ADR-0008), unlock progression, achievement badges (ADR-0015),
and the single atomic commit.

The caller is responsible for resolving the event/participation/tier, gating, and deciding
that a solve is legitimate (e.g. a validated flag). CompleteTier assumes a valid solve and
receives the already-loaded `participation` and `tier` entities, so it performs no extra
lookups for them.

Its consumer is SubmitFlag — deterministic flag submission is the only completion mechanism.
"""

from __future__ import annotations

from datetime import datetime, timezone

from app.application.badges.award_badges import AwardBadges
from app.domain.entities.participation import Participation
from app.domain.entities.tier import Tier
from app.domain.entities.tier_completion import TierCompletion
from app.domain.ports.competition import (
    HintRepository,
    HintRevealRepository,
    ParticipationRepository,
    TierCompletionRepository,
)
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.services.score_calculator import ScoreCalculator


class CompleteTier:
    def __init__(
        self,
        completions: TierCompletionRepository,
        hints: HintRepository,
        reveals: HintRevealRepository,
        participations: ParticipationRepository,
        uow: UnitOfWork,
        score_calculator: ScoreCalculator,
        award_badges: AwardBadges,
    ) -> None:
        self._completions = completions
        self._hints = hints
        self._reveals = reveals
        self._participations = participations
        self._uow = uow
        self._score_calculator = score_calculator
        self._award_badges = award_badges

    async def execute(self, *, participation: Participation, tier: Tier) -> TierCompletion:
        # Already solved? Return the existing record without re-awarding or re-unlocking
        # (idempotent; audit preserved) — identical to today's "already solved -> skip".
        existing = await self._completions.get_for_participation_and_tier(
            participation.id, tier.id
        )
        if existing is not None:
            return existing

        # Freeze the score at solve time (ADR-0004, ADR-0008): the tier's base points reduced
        # by the penalties of the hints this participant revealed for THIS tier. Reuses the
        # existing hint/reveal repositories; the pure ScoreCalculator applies the rule.
        tier_hints = await self._hints.list_for_tier(tier.id)
        penalty_by_hint_id = {hint.id: hint.penalty_points for hint in tier_hints}
        reveals = await self._reveals.list_for_participation(participation.id)
        revealed_penalties = [
            penalty_by_hint_id[reveal.hint_id]
            for reveal in reveals
            if reveal.hint_id in penalty_by_hint_id
        ]
        breakdown = self._score_calculator.calculate(
            base_points=tier.base_points, revealed_penalties=revealed_penalties
        )

        # Record the solve (unique per participation+tier), with the frozen score, and advance
        # progression. The completion, score, and unlock share one commit below (atomic).
        completion = await self._completions.create(
            participation_id=participation.id,
            tier_id=tier.id,
            solved_at=datetime.now(timezone.utc),
            base_points=breakdown.base_points,
            penalty_points=breakdown.penalty_points,
            awarded_points=breakdown.awarded_points,
        )
        new_unlocked = max(participation.current_unlocked_tier, tier.order + 1)
        if new_unlocked != participation.current_unlocked_tier:
            await self._participations.update_unlocked_tier(participation.id, new_unlocked)
        # Badges this solve earns, saved in the same transaction as the solve (ADR-0015).
        await self._award_badges.execute(participation=participation, tier=tier, completion=completion)
        await self._uow.commit()
        return completion
