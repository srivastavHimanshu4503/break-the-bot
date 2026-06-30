# ADR-0001: Tier is the first-class entity

- **Status:** Accepted — 2026-06-30
- **Supersedes:** the Challenge-centric model in the original architecture draft.

## Context

The original architecture draft modeled a `Challenge` that owned `Objectives`, with
"tier" as a mere attribute. The agreed product vision, however, defines the competition
as a strictly sequential set of **Tiers**: each tier is a distinct, pre-configured AI
assistant with its own guardrail strength, its objective(s), and its hints. Participants
do not choose challenges; they progress tier by tier. The platform must let new tiers be
added over time without changing core application logic.

## Decision

**Tier is the central, first-class domain entity.** A Tier owns:

- its configuration — system prompt, guardrail configuration, and a reference to the LLM
  provider/model it runs on;
- one or more **Objectives** (for the MVP, exactly one per tier — see ADR for completion
  semantics in the architecture doc), modeled as children of the Tier so more can be added
  later without a schema refactor;
- one or more **Hints**.

Progression and completion are tracked per Tier. Tier configuration is **data-driven**
(stored as rows), so adding or editing a tier is a data operation, not a code change.

## Alternatives Considered

- **Challenge-centric model (original draft):** keep `Challenge` as the unit with tier as
  an attribute. Rejected — it adds a layer of indirection that buys nothing for this
  product and conflicts with the sequential, tier-by-tier mental model.
- **Flat objectives with no tier grouping:** rejected — loses the sequential-progression
  and per-tier-guardrail semantics that are core to the competition.

## Consequences

- The schema and domain language center on `tiers` (the term "Challenge" is retired).
- New tiers/objectives/hints are added as data; core logic is untouched (extensibility by
  data and registration, per CLAUDE.md).
- Tier configuration (system prompt, guardrails, provider/model) lives in the database.
- Objective is modeled as a child of Tier from the start, so moving from one-objective-per-
  tier to many later requires no structural change.
