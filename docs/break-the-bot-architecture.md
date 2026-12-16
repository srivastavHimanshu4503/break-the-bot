# Break the Bot — Architecture (Current)

> **Status:** Living document. This is the reconciled, current architecture and the
> "Current Architecture" source of truth in `docs/architecture-index.md`.
> Decision *rationale* lives in the ADRs under `docs/adr/`; this document describes the
> resulting system. Where a topic is governed by an ADR, the ADR wins.
>
> This version supersedes the earlier exploratory draft. Superseded ideas — a
> Challenge-centric model, base+speed-bonus scoring, Redis as a live store for the MVP,
> post-event message purging, and OAuth/SSO login — have been removed to match the
> approved decisions (see ADR-0001, ADR-0004, ADR-0005, ADR-0006 and the Authentication
> and Infrastructure sections below).

---

## 1. Purpose & Scale

Break the Bot is an internal AI red-teaming competition platform. Participants progress
through a strictly sequential series of **Tiers**, each a pre-configured AI assistant with
progressively stronger guardrails. By conversing with a tier's assistant, a participant
tries to satisfy that tier's objective; success is validated automatically, a score is
awarded (reduced by any hints used), and the next tier unlocks. A cumulative leaderboard
ranks participants.

It is built as a long-lived, extensible product: new providers, tiers, objectives, hints,
and validators are added by **data and registration**, not by editing core logic. Target
scale is **20–200 participants per event**; the MVP prioritizes simplicity, maintainability,
and reliability over premature optimization.

---

## 2. Engineering & Architecture Principles

Governed by `CLAUDE.md`. In short: Clean / Hexagonal architecture (dependencies point
inward); ports and adapters for everything external; a single typed configuration object;
a composition root with no import-time side effects; extensibility by data and registration;
fail fast and loudly; and "introduce technology only when a concrete feature requires it."

---

## 3. Domain Model

The core entities and their relationships (implemented only when a milestone requires them):

```mermaid
erDiagram
    EVENTS ||--o{ PARTICIPATIONS : has
    USERS ||--o{ PARTICIPATIONS : enrolls
    EVENTS ||--o{ TIERS : contains
    TIERS ||--|| OBJECTIVES : "has (1 in MVP, N-capable)"
    TIERS ||--o{ HINTS : offers
    OBJECTIVES ||--|| VALIDATOR_CONFIGS : validated_by
    PARTICIPATIONS ||--o{ TIER_PROGRESS : tracks
    TIERS ||--o{ TIER_PROGRESS : for
    PARTICIPATIONS ||--o{ CONVERSATIONS : owns
    TIERS ||--o{ CONVERSATIONS : scoped_to
    CONVERSATIONS ||--o{ MESSAGES : contains
    CONVERSATIONS ||--o{ SUBMISSIONS : records
    PARTICIPATIONS ||--o{ HINT_USAGE : reveals
    HINTS ||--o{ HINT_USAGE : revealed_in
    PARTICIPATIONS ||--o{ TIER_COMPLETIONS : earns
    TIERS ||--o{ TIER_COMPLETIONS : completed
    EVENTS ||--o{ LEADERBOARD : ranks
```

Key points (see ADRs for rationale):

- **Tier is first-class** (ADR-0001): each tier owns its system prompt, guardrail config,
  provider/model reference, one objective (MVP; schema supports N), and hints.
- **Event scoping** (ADR-0003): participation, progress, completions, and leaderboard are
  per `event_id`; user accounts persist across events.
- **Multi-turn conversations** (ADR-0002): a participant's attempt at a tier is a
  conversation of messages; submissions reference the conversation.
- **Scoring snapshot** (ADR-0004): a `tier_completion` freezes `score_awarded`,
  `hints_used`, `completed_at`, and the solving submission.
- **Retention** (ADR-0005): conversations, messages, and submissions are retained durably.
- **Validator config** is data (`validator_type` + params); validator implementations are
  code in a registry.

Entities are **not** created until the milestone that needs them. The current codebase
(through Milestone 0.2) contains no tables yet.

---

## 4. Progression & Scoring

- Progression is **strictly sequential**: a participant must complete the current tier
  before the next unlocks. Tiers cannot be skipped, and a completed tier cannot be replayed
  for more points.
- **Completion (MVP):** a tier has one objective; the first submission whose validation
  succeeds completes the tier (idempotent — a tier scores once per participant per event).
- **Score** = tier base points minus a configurable reduction for hints revealed for that
  tier. Frozen at completion (ADR-0004).
- **Leaderboard** is cumulative per event, ranked by total score, tie-broken by earliest
  completion time.
- **Resumability:** all state is in PostgreSQL, so a participant resumes their current tier
  and conversation after logging back in.

---

## 5. LLM Provider Abstraction (ADR-0006)

Application logic depends only on an abstract, **history-aware** `LLMProvider` port.
The application layer is **provider-agnostic and location-agnostic**: a provider may execute
locally (Ollama), remotely (OpenAI, Anthropic, Gemini), or via a self-hosted inference
server (vLLM, TGI), without any change to application logic — the backend never knows
whether the model runs locally or in the cloud. Concrete adapters live in infrastructure;
**Ollama is the first adapter** and runs in its own container, reached over the Docker
network. Provider and model are chosen by configuration and referenced per tier. No
provider-specific logic exists outside its adapter; future providers (OpenAI, Anthropic,
Gemini, Azure OpenAI) are added as new adapters implementing the same port.

```mermaid
flowchart LR
    APP["Application / Use Cases"] --> PORT["«port» LLMProvider (history-aware)"]
    PORT --> OL["OllamaAdapter (first)"]
    PORT --> FUT["Future: OpenAI · Anthropic · Gemini · Azure"]
    OL --> OLS["Ollama container (Docker network)"]
```

---

## 6. Validation

Each tier's objective is validated **automatically and server-side** by a pluggable
validator. Validators are code, registered by `validator_type`, and configured by data
(`params`). A validator reads the conversation/submission and returns success/failure,
the awarded score inputs, and completion — which drives unlocking the next tier. New
validation strategies are added by registering a new implementation, never by editing
existing branching logic.

---

## 7. Guardrails

Guardrail *strength* increases per tier and is expressed as tier configuration — primarily
the system prompt plus application-layer pre/post checks — and is **independent of the LLM
provider**. Guardrails are what participants attempt to defeat; their configuration is data
attached to each tier, so adding or hardening tiers is a data operation.

---

## 8. Persistence & Infrastructure

- **PostgreSQL is the system of record** for all entities and all retained submissions.
- **Redis is intentionally absent** until a concrete feature requires it (e.g. a future
  real-time leaderboard, caching, or rate limiting). For the MVP, the leaderboard is served
  from PostgreSQL and refreshed by polling — no live push. This follows the CLAUDE.md
  infrastructure philosophy.
- **Schema changes run as a discrete migration step** (Alembic), never inside the
  application process, so the app can scale horizontally without races.
- **Configuration and secrets come from the environment**; nothing sensitive is committed.
- Services are containerized with first-class liveness/readiness checks; dependents wait for
  genuine readiness.
- **Ollama is treated as an external AI service, similar to a database.** The backend
  communicates with it over HTTP and never imports or embeds Ollama directly; all
  interaction is confined to the Ollama adapter (see §5 and ADR-0006).

---

## 9. Authentication

No OAuth, no SSO, no external identity providers. **Administrators pre-create participant
accounts** (username + password, hashed). On first login a participant sets their **display
name**, which is shown on the leaderboard. Authentication sits behind a port so a future
identity mechanism could be introduced without changing application logic. Users carry a
role (participant / admin).

---

## 10. Administration (future milestones)

Admins will be able to create accounts, reset passwords, define tiers/objectives/hints,
configure validators, monitor progress, view submissions, and export results — each
implemented only in the milestone that needs it.

---

## 11. MVP Workflow (target)

```mermaid
flowchart TD
    L[Login] --> T1[Tier 1]
    T1 --> S[Prompt submission - multi-turn]
    S --> P[Selected LLM provider - Ollama]
    P --> V[Validator]
    V --> SC[Score - base minus hints]
    SC --> U[Tier unlock]
    U --> LB[Leaderboard update]
```

---

## 12. Build Sequence (high level)

Foundation → persistence → authentication & accounts → tiers/objectives/conversations →
LLM provider integration → validation & scoring → progression & leaderboard → administration
→ deployment hardening. Each milestone is delivered in small, individually tested phases per
CLAUDE.md. Infrastructure (e.g. Redis, additional providers) is introduced only at the
milestone that requires it.

---

## 12.1 Testing & Verification

Governed by the Testing Policy in `CLAUDE.md`; tooling is recorded in ADR-0012.

- **Unit** (`backend/tests/unit`, `frontend-v2/src/**/*.test.ts(x)`): one layer at a time
  through its ports, with in-memory fakes. No network, database, or LLM.
- **Integration** (`backend/tests/integration`): the real `create_app()` and repositories
  against a disposable PostgreSQL 16 (Testcontainers) migrated with Alembic. The LLM port is
  bound to a deterministic fake. Every HTTP route is covered; a route inventory test fails
  when an endpoint is added without tests.
- **End-to-end** (`tests/e2e`): Playwright drives Chromium against an isolated compose stack
  (`docker-compose.e2e.yml`) that uses the `scripted` LLM adapter, a test-only
  implementation of the `LLMProvider` port that `Settings` rejects in production.
- **CI** (`.github/workflows/ci.yml`): unit, integration, and frontend checks on every push
  and pull request; E2E after they pass.

## 13. Decision Records

Significant decisions are recorded as ADRs under `docs/adr/`. The current set:

- ADR-0001 — Tier is the first-class entity
- ADR-0002 — Multi-turn conversation model
- ADR-0003 — Event entity for multi-event support
- ADR-0004 — Hints-only scoring with earliest completion tie-break
- ADR-0005 — Retain all prompt submissions
- ADR-0006 — LLM provider abstraction (Ollama first)
- ADR-0012 — Testing strategy, test tooling, and CI pipeline

See `docs/architecture-index.md` for the full navigation map.
