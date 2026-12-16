# ADR-0009: Leaderboard computed on-read from frozen scores

- **Status:** Accepted — 2026-07-05
- **Relates to:** ADR-0004 (hints-only scoring with time tie-break) and ADR-0008 (scores frozen
  as snapshots on `TierCompletion`). This ADR records how those frozen scores are turned into a
  ranking.

## Context

Milestone 0.7 adds the leaderboard. The scores it ranks are already frozen on
`tier_completions` (`awarded_points`, with `solved_at` for tie-breaking), so the leaderboard is
a pure projection of existing, trusted data — no new scoring logic and no new persisted state.
The competition is a one-day internal event at small scale (tens of participants, a handful of
tiers). We need rankings that are fair, deterministic, and reproducible, without adding
operational complexity.

## Decision

- **Compute the leaderboard live from PostgreSQL on each request** by aggregating the frozen
  `awarded_points` on `tier_completions`. No caching, no materialized view, no precomputation,
  no background jobs, no Redis, no WebSockets.
- **Scope strictly to the single live event** (`EventRepository.get_live()`). Clients cannot
  request another or an ended event; participants only ever see the current live board.
- **Include all enrolled participants** via a LEFT JOIN from `participations` to
  `tier_completions`, so a participant with zero solves still appears with `total_score = 0`.
- **Deterministic ordering:** `total_score` DESC, then earliest `last_solved_at`
  (`MAX(solved_at)`) ASC with nulls last, then `username` ASC. The `username` key guarantees a
  strict total order so rankings never wobble between requests.
- **Sequential ranks (1, 2, 3, …) assigned by position** in that order. We do **not** use SQL
  `RANK()`/`DENSE_RANK()`.
- **Rank assignment lives in the application layer.** The repository returns ordered, unranked
  `LeaderboardStanding` rows; the use case wraps each with its 1-based position.

## Alternatives Considered

- **Cached / materialized / precomputed leaderboard** — rejected: unnecessary at this scale and
  it introduces staleness and extra infrastructure for no MVP benefit.
- **SQL `RANK()` / `DENSE_RANK()`** — rejected: the deterministic total order already yields
  unique sequential positions, so simple enumeration is clearer and avoids shared-rank
  ambiguity.
- **Ranking computed in SQL** — deferred: keeping rank assignment in the application keeps that
  policy in one small, testable place, consistent with how scoring lives in `ScoreCalculator`.

## Consequences

- Rankings are always fresh, deterministic, and reproducible, read straight from the source of
  truth.
- Cost is one aggregate query per request — trivial at tens of participants. If scale ever
  grows, an index on `participations.event_id` (and only then, caching) can be added; both are
  deliberately out of scope now.
- Zero-solve participants appear at the bottom of the board with `total_score = 0`.
- The leaderboard adds no tables, no columns, and no migration — it is a read model over
  existing data.

## Amendment: live refresh by polling, not Redis (2026-12)

The leaderboard page must update on its own. Redis pub/sub (or a push channel) would make
that event-driven, but adding Redis only for this was rejected: it is a new running service
for one feature, against the "introduce technology only when a concrete feature requires it"
rule, when a cheaper option meets the need. `frontend-v2` therefore polls
`GET /leaderboard` every 15 seconds while the leaderboard page is open
(`LIVE_REFRESH_INTERVAL_MS`); React Query pauses polling in hidden tabs. At 20-200 players
that is at most about 13 aggregate queries per second. Revisit with a push channel (and Redis
only if there are several backend replicas) if the player count grows by an order of magnitude.
