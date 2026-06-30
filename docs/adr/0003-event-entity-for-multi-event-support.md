# ADR-0003: Event entity for multi-event support

- **Status:** Accepted — 2026-06-30

## Context

Break the Bot is a long-lived internal platform intended to host the competition more than
once over time. The product vision listed core entities but did not include an explicit
"Event." Without one, all participation, progression, scores, and leaderboard data belong
to a single implicit global competition, so running a second event later means wiping or
migrating data and loses historical results.

## Decision

Introduce an **Event** entity. Participation, tier progression, score records, and the
leaderboard are all **scoped by `event_id`**.

- A user account is durable across events; their progress/score/leaderboard standing is
  per event.
- Tier/objective/hint definitions may be associated with an event (or templated and
  attached per event), so each event can evolve its content.

## Alternatives Considered

- **Single implicit global event (no Event table):** simpler now, but cannot run repeat
  competitions without destructive resets, and discards history. Rejected — cheap to model
  now, painful to retrofit.

## Consequences

- `event_id` foreign keys appear on participation, progression, score, and leaderboard
  tables.
- Clean resets between events; full historical standings are preserved.
- The leaderboard query is always event-scoped.
- Slightly more schema and a small amount of additional join complexity, accepted as
  worthwhile for a repeatable, long-lived product.
