# Architecture Index

Navigation map for Break the Bot. Each topic points to its **source of truth** — the
document that governs that topic. When documents disagree, the source of truth listed here
wins, and ADRs govern the specific decisions they record.

## Sources of truth

| Topic | Source of Truth |
|-------|-----------------|
| Engineering Principles, Testing Policy, Workflow | [`CLAUDE.md`](../CLAUDE.md) |
| Current Architecture | [`docs/break-the-bot-architecture.md`](break-the-bot-architecture.md) |
| Setup, run, and verification commands | [`docs/developer-guide.md`](developer-guide.md) |
| Concepts and milestone history (teaching) | [`docs/training-manual.md`](training-manual.md) |
| Tier Model | [ADR-0001](adr/0001-tier-is-first-class-entity.md) |
| Conversation Model | [ADR-0002](adr/0002-multi-turn-conversation-model.md) |
| Event Model | [ADR-0003](adr/0003-event-entity-for-multi-event-support.md) |
| Scoring | [ADR-0004](adr/0004-hints-only-scoring-with-time-tiebreak.md), [ADR-0008](adr/0008-freeze-scores-as-snapshots-on-tier-completion.md) |
| Prompt Retention | [ADR-0005](adr/0005-retain-all-prompt-submissions.md) |
| AI Provider Abstraction | [ADR-0006](adr/0006-llm-provider-abstraction.md) |
| Authentication / Token Strategy | [ADR-0007](adr/0007-jwt-access-token-only.md) |
| Leaderboard | [ADR-0009](adr/0009-leaderboard-computed-on-read.md) |
| Solving a tier (flag submission) | [ADR-0011](adr/0011-flag-submission-ownership.md) |
| Testing Strategy & CI | [ADR-0012](adr/0012-testing-strategy-and-ci.md) |
| Frontend | [ADR-0013](adr/0013-frontend-v2-vite-spa.md) |
| Gameplay engineering (current gameplay, domain model, experience packs, plans) | [`docs/gameplay-engineering/`](gameplay-engineering/) |
| Gameplay UX (tier workspace, design system, accessibility) | [`docs/gameplay-ux/GX-README.md`](gameplay-ux/GX-README.md) |
| Items awaiting the developer's decision | [`todo.md`](../todo.md) |

## Architecture Decision Records

ADRs live in `docs/adr/` and follow the format: Title · Status · Context · Decision ·
Alternatives Considered · Consequences.

| ADR | Title | Status |
|-----|-------|--------|
| [0001](adr/0001-tier-is-first-class-entity.md) | Tier is the first-class entity | Accepted |
| [0002](adr/0002-multi-turn-conversation-model.md) | Multi-turn conversation model | Accepted |
| [0003](adr/0003-event-entity-for-multi-event-support.md) | Event entity for multi-event support | Accepted |
| [0004](adr/0004-hints-only-scoring-with-time-tiebreak.md) | Hints-only scoring with earliest completion tie-break | Accepted |
| [0005](adr/0005-retain-all-prompt-submissions.md) | Retain all prompt submissions for auditing and analytics | Accepted |
| [0006](adr/0006-llm-provider-abstraction.md) | LLM provider abstraction (Ollama first, future via adapters) | Accepted |
| [0007](adr/0007-jwt-access-token-only.md) | JWT access-token-only authentication for the MVP | Accepted |
| [0008](adr/0008-freeze-scores-as-snapshots-on-tier-completion.md) | Freeze scores as snapshots on tier completion | Accepted |
| [0009](adr/0009-leaderboard-computed-on-read.md) | Leaderboard computed on read from frozen scores | Accepted |
| [0010](adr/0010-frontend-architecture.md) | Frontend architecture (Next.js + BFF) | Superseded by 0013 |
| [0011](adr/0011-flag-submission-ownership.md) | Flag submission replaces the LLM judge | Accepted (amended) |
| [0012](adr/0012-testing-strategy-and-ci.md) | Testing strategy, test tooling, and CI pipeline | Accepted |
| [0013](adr/0013-frontend-v2-vite-spa.md) | `frontend-v2` (Vite + React SPA) is the supported frontend | Accepted |
| [0014](adr/0014-event-experience-packs.md) | Each event carries its own experience pack; images in PostgreSQL | Accepted |
| [0015](adr/0015-achievement-badges.md) | Achievement badges are earned at solve time and kept | Accepted |
| [0016](adr/0016-tier-guardrails.md) | Per-tier guardrails that push players toward breaking the persona | Accepted |

## How these documents relate

- **`CLAUDE.md`** — durable engineering principles, the Testing Policy, and the Definition of
  Done. Governs *how* we build.
- **`docs/break-the-bot-architecture.md`** — the reconciled current architecture. Describes
  *what* the system is, and defers decision rationale to the ADRs.
- **`docs/adr/`** — the *why* behind individual decisions, including what they supersede.
- **`docs/developer-guide.md`** — *how to run and verify* it, command by command.

## Adding a new ADR

1. Copy the format from any existing ADR.
2. Number it sequentially (`NNNN-short-title.md`).
3. Set Status (Proposed → Accepted / Superseded).
4. If it supersedes a prior decision, say so in both ADRs.
5. Add it to the tables above and, if it changes the system, update
   `docs/break-the-bot-architecture.md`.
6. Run `python scripts/check_doc_links.py` to confirm every link resolves.
