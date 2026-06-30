# ADR-0005: Retain all prompt submissions for auditing and analytics

- **Status:** Accepted — 2026-06-30
- **Supersedes:** the "purge conversation messages after the event" retention policy in the
  original architecture draft.

## Context

The original draft proposed purging conversation messages after an event, keeping only
attempts and the final leaderboard. The product vision instead requires that **every
prompt a participant submits be stored**, to support auditing, replay, analytics, and
future improvements to validation/evaluation. For a red-teaming platform, the submitted
prompts are the most valuable artifact produced.

## Decision

**All prompt submissions and conversation messages are retained durably in PostgreSQL.**
There is no automatic post-event purge. Stored data includes, per submission: the prompt,
the model response, the resolved provider/model, the validation outcome, and timing/token
metadata, linked to the participant, tier, conversation, and event.

## Alternatives Considered

- **Purge messages after the event (original draft):** smaller storage footprint, but
  destroys the audit/replay/analytics value that is an explicit product goal. Rejected.

## Consequences

- `conversations`, `messages`, and submission/attempt records are persisted and retained.
- Enables audit trails, conversation replay, attack-pattern analytics, and offline
  evaluation of validator quality.
- Storage grows with usage; at the expected scale (20–200 participants per event) this is
  comfortably within PostgreSQL's capacity.
- A future archival/retention policy can be layered on if long-term volume warrants it,
  without changing the default "retain" behavior.
- Stored content is internal, participant-authored red-team text; handle under normal
  internal-data practices.
