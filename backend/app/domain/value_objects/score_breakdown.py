"""Score breakdown value object.

An immutable snapshot of how a tier's awarded score was derived: the tier's base points, the
total hint penalty applied, and the final awarded points (floored at zero). It is produced by
`ScoreCalculator` (a pure domain service) and, at solve time, frozen onto the `TierCompletion`
audit record so later configuration or hint changes can never alter a past result
(ADR-0004, ADR-0008).

Framework-free: a plain, immutable dataclass with no I/O or library dependencies.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ScoreBreakdown:
    """Immutable result of scoring one solved tier."""

    base_points: int  # the tier's configured base points at solve time
    penalty_points: int  # total penalty applied = sum of revealed-hint penalties
    awarded_points: int  # final score = max(0, base_points - penalty_points)
