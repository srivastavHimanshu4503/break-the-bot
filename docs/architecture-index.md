# Architecture Index

Navigation map for Break the Bot. Each topic points to its **source of truth** — the
document that governs that topic. When documents disagree, the source of truth listed here
wins, and ADRs govern the specific decisions they record.

## Sources of truth

| Topic | Source of Truth |
|-------|-----------------|
| Engineering Principles | `CLAUDE.md` |
| Current Architecture | `docs/break-the-bot-architecture.md` |
| Tier Model | `docs/adr/0001-tier-is-first-class-entity.md` (ADR-0001) |
| Conversation Model | `docs/adr/0002-multi-turn-conversation-model.md` (ADR-0002) |
| Event Model | `docs/adr/0003-event-entity-for-multi-event-support.md` (ADR-0003) |
| Scoring | `docs/adr/0004-hints-only-scoring-with-time-tiebreak.md` (ADR-0004) |
| Prompt Retention | `docs/adr/0005-retain-all-prompt-submissions.md` (ADR-0005) |
| AI Provider Abstraction | `docs/adr/0006-llm-provider-abstraction.md` (ADR-0006) |
| Authentication / Token Strategy | `docs/adr/0007-jwt-access-token-only.md` (ADR-0007) |
| Testing Strategy & CI | `docs/adr/0012-testing-strategy-and-ci.md` (ADR-0012) |

## Architecture Decision Records

ADRs live in `docs/adr/` and follow the format: Title · Status · Context · Decision ·
Alternatives Considered · Consequences.

| ADR | Title | Status |
|-----|-------|--------|
| 0001 | Tier is the first-class entity | Accepted |
| 0002 | Multi-turn conversation model | Accepted |
| 0003 | Event entity for multi-event support | Accepted |
| 0004 | Hints-only scoring with earliest completion tie-break | Accepted |
| 0005 | Retain all prompt submissions for auditing and analytics | Accepted |
| 0006 | LLM provider abstraction (Ollama first, future via adapters) | Accepted |
| 0007 | JWT access-token-only authentication for the MVP | Accepted |
| 0012 | Testing strategy, test tooling, and CI pipeline | Accepted |

## How these documents relate

- **`CLAUDE.md`** — durable engineering principles and the Definition of Done. Governs *how*
  we build.
- **`docs/break-the-bot-architecture.md`** — the reconciled current architecture. Describes
  *what* the system is, and defers decision rationale to the ADRs.
- **`docs/adr/`** — the *why* behind individual decisions, including what they supersede.

## Adding a new ADR

1. Copy the format from any existing ADR.
2. Number it sequentially (`NNNN-short-title.md`).
3. Set Status (Proposed → Accepted / Superseded).
4. If it supersedes a prior decision, say so in both ADRs.
5. Add it to the tables above and, if it changes the system, update
   `docs/break-the-bot-architecture.md`.
