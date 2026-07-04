"""Score calculation — a pure domain service.

Implements the canonical, hints-only scoring rule (ADR-0004): a tier is worth its configured
base points, reduced by the penalties of the hints the participant revealed for that tier,
and floored at zero (a heavily-hinted solve is worth 0, never negative). The output is a
`ScoreBreakdown` snapshot that the application layer freezes onto the `TierCompletion` at
solve time, so later configuration or hint changes never alter a past result (ADR-0008).

This service is deliberately pure: no I/O, no clock, no framework or SQLAlchemy imports. The
application layer gathers the inputs — the tier's `base_points` and the penalties of the
hints already revealed for that tier — and passes them in. Keeping the "how penalties
combine into a score" rule here (rather than in a use case) means the policy has one home and
is trivially unit-testable.
"""

from __future__ import annotations

from collections.abc import Iterable

from app.domain.value_objects.score_breakdown import ScoreBreakdown


class ScoreCalculator:
    """Computes the frozen score for a single solved tier (hints-only, floored at zero)."""

    def calculate(
        self, *, base_points: int, revealed_penalties: Iterable[int]
    ) -> ScoreBreakdown:
        """Return the score breakdown for one solved tier.

        Args:
            base_points: the tier's configured base points (non-negative).
            revealed_penalties: the penalty of each hint the participant had revealed for this
                tier at solve time (each non-negative). Order is irrelevant; only the sum
                matters.

        Fails fast on negative inputs — those represent invalid authored data or a caller bug,
        not a valid scoring scenario.
        """
        if base_points < 0:
            raise ValueError("base_points must be non-negative")

        penalties = list(revealed_penalties)
        if any(penalty < 0 for penalty in penalties):
            raise ValueError("hint penalty points must be non-negative")

        penalty_total = sum(penalties)
        awarded = max(0, base_points - penalty_total)

        return ScoreBreakdown(
            base_points=base_points,
            penalty_points=penalty_total,
            awarded_points=awarded,
        )
