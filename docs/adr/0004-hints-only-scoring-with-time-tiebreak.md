# ADR-0004: Hints-only scoring with earliest completion as tie-break

- **Status:** Accepted — 2026-06-30
- **Supersedes:** the "base points + speed bonus" scoring in the original architecture draft.

## Context

Two scoring models had been proposed: the original draft used base points plus a
time-decaying **speed bonus**; the product vision used base points **reduced by hint
usage**. We need one canonical, explainable model. The competition is internal and should
feel fair and easy to reason about.

## Decision

- **Score per tier = the tier's base points, reduced by the hints the participant revealed**
  for that tier (more hints revealed → lower maximum obtainable score). The exact reduction
  curve is configurable per tier.
- **Tie-break:** when participants have equal total scores, the one who **reached that score
  earliest** (earliest completion timestamp) ranks higher.
- **Score is a snapshot, frozen at tier completion.** The completion record stores the
  awarded score, the number of hints used, and the submission that solved the tier. Later
  changes to the scoring configuration do not retroactively alter past results.
- Hints, once revealed, stay revealed — a participant cannot "un-reveal" a hint to recover
  points.

## Alternatives Considered

- **Base + speed bonus (original draft):** more dynamic but harder to compute and explain,
  and rewards raw speed over thoughtful red-teaming. Rejected.
- **Hints-only with no tie-break:** simplest, but produces ambiguous winners on ties.
  Rejected.

## Consequences

- Schema needs per-tier hint definitions, per-participant hint-usage tracking, and a tier-
  completion record storing `score_awarded`, `hints_used`, `completed_at`, and the solving
  submission reference.
- Ranking is deterministic: total score, then earliest completion time.
- Scoring is auditable and stable over time because awarded scores are snapshots.
- The leaderboard (ADR scope) ranks by frozen totals with the time tie-break.
