# ADR-0008: Freeze scores as snapshots on the TierCompletion record

- **Status:** Accepted — 2026-07-05
- **Relates to:** ADR-0004 (hints-only scoring with time tie-break), which established that an
  awarded score is a snapshot frozen at completion. This ADR records *where and how* that
  snapshot is stored.

## Context

Milestone 0.6 turns a validated solve into points: a tier's base points reduced by the
penalties of the hints the participant revealed, floored at zero. The 0.7 leaderboard will
rank participants on these points. We need the awarded score to be **stable, reproducible,
and auditable** — a participant's past result must not silently change if an admin later edits
a tier's base points or a hint's penalty, or if the participant reveals another hint on a tier
they already solved.

`TierCompletion` already exists as the immutable, one-per-`(participation, tier)` audit record
created at solve time (it stores `solved_at` and the judge verdict). The question is whether
the awarded score should live **on that record**, in a **separate scores table**, or be
**recomputed on read** from current configuration.

## Decision

- **Store the score as snapshot columns on `TierCompletion`:** `base_points`,
  `penalty_points` (the total penalty applied), and `awarded_points` (the final, floored
  result). The value is written **once**, inside the same transaction that records the
  completion and unlocks the next tier.
- **Never recompute on read.** All consumers (the participant's `total_score`, the 0.7
  leaderboard) read the frozen `awarded_points`. Snapshotting `base_points` and
  `penalty_points` alongside it makes every stored score fully self-explaining.
- The existing `UNIQUE (participation_id, tier_id)` constraint, plus the "already solved →
  skip" guard in the solve path, guarantees the score is computed and written exactly once,
  which is what makes it "frozen."

## Alternatives Considered

- **Recompute on read from current tier/hint config.** No duplicated columns, but scores
  would drift whenever configuration changed, breaking reproducibility and auditability, and
  making the leaderboard non-deterministic over time. Rejected.
- **A separate `scores` (ledger) table.** A dedicated table keyed by `(participation, tier)`
  would duplicate the 1:1 relationship `TierCompletion` already models, adding a join and a
  second write for no additional capability at this scope. Rejected under YAGNI; it can be
  introduced later if scoring ever needs multiple entries per solve.

## Consequences

- Scores are immutable historical facts: editing tier base points or hint penalties, or
  revealing hints after a solve, cannot change a past result.
- The 0.7 leaderboard becomes a cheap, deterministic aggregate (`SUM(awarded_points)` with a
  `solved_at` tie-break) over frozen rows — no recomputation, no new writes.
- `tier_completions` carries three extra integer columns (added in migration `0011`), a small
  and justified duplication in exchange for auditability and stability.
- The calculation itself lives in a pure domain service (`ScoreCalculator`) returning a
  `ScoreBreakdown` value object, keeping the rule testable and independent of persistence.
