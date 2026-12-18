# Break the Bot — Architecture (Current)

> **Status:** Living document. This is the reconciled, current architecture and the
> "Current Architecture" source of truth in [`docs/architecture-index.md`](architecture-index.md).
> Decision *rationale* lives in the ADRs under `docs/adr/`; this document describes the
> resulting system. Where a topic is governed by an ADR, the ADR wins.
>
> It describes the code as of migration `0020_message_guardrails`. When the code changes, this
> document changes in the same change set (CLAUDE.md, Documentation Maintenance).

---

## 1. Purpose & Scale

Break the Bot is an internal AI red-teaming competition platform run as a Capture the Flag.
Participants progress through a strictly sequential series of **Tiers**. Each tier is an AI
assistant with its own system prompt that hides a **flag** (`BTB{...}`). A participant chats
with the assistant to make it reveal the flag, then submits the flag; an exact match solves
the tier, awards a score (reduced by any hints revealed), and unlocks the next tier. A
leaderboard ranks participants in the live event.

Target scale is **20–200 participants per event**. The design favors simplicity,
maintainability, and reliability over premature optimization.

---

## 2. Engineering & Architecture Principles

Governed by [`CLAUDE.md`](../CLAUDE.md). In short: Clean / Hexagonal architecture (dependencies
point inward); ports and adapters for everything external; a single typed configuration
object; a composition root with no import-time side effects; extensibility by data and
registration; fail fast and loudly; and introduce technology only when a concrete feature
requires it. Testing and documentation are gates on every phase.

### Backend layers (`backend/app/`)

| Layer | Folder | Holds |
|-------|--------|-------|
| Domain | `domain/` | Entities, value objects, ports (`Protocol` interfaces), pure services (`ScoreCalculator`, single-live-event rule). No framework imports. |
| Application | `application/` | One use case per action (e.g. `SendMessage`, `SubmitFlag`, `CompleteTier`, `RestartEvent`). Owns the transaction via the `UnitOfWork` port. |
| Infrastructure | `infrastructure/` | Adapters: SQLAlchemy repositories and unit of work, Argon2 hasher, JWT token service, in-memory rate limiter, LLM providers. |
| Delivery | `api/` | FastAPI routers (`api/v1/`), request/response schemas, and the composition root `api/dependencies.py`. |

`app/main.py` builds the app (`create_app(settings)`); the database engine is opened from
those settings in the lifespan. `agents/`, `guardrails/`, `validation/`, and `workers/` are
reserved, empty folders.

---

## 3. Domain Model

Tables that exist today (PostgreSQL, created by Alembic migrations `0001`–`0020`):

```mermaid
erDiagram
    USERS ||--o| OTP : "one-time password (until first sign-in)"
    USERS ||--o{ PARTICIPATIONS : enrolls
    EVENTS ||--o{ PARTICIPATIONS : has
    EVENTS ||--o{ TIERS : contains
    TIERS ||--|| OBJECTIVES : "has exactly one"
    TIERS ||--o{ HINTS : offers
    PARTICIPATIONS ||--o{ HINT_REVEALS : reveals
    HINTS ||--o{ HINT_REVEALS : "revealed in"
    PARTICIPATIONS ||--o{ CONVERSATIONS : owns
    TIERS ||--o{ CONVERSATIONS : "scoped to"
    CONVERSATIONS ||--o{ MESSAGES : contains
    PARTICIPATIONS ||--o{ TIER_COMPLETIONS : earns
    TIERS ||--o{ TIER_COMPLETIONS : "completed as"
    EVENTS }o--o{ ASSETS : "experience refers to"
    PARTICIPATIONS ||--o{ PARTICIPANT_BADGES : earns
```

Key points (see ADRs for rationale):

- **Tier is first-class** ([ADR-0001](adr/0001-tier-is-first-class-entity.md)): it owns its
  system prompt, guardrail config, optional provider/model override, base points, solve
  strategy (`submit_flag`), flag, exactly one objective, and ordered hints.
- **Event scoping** ([ADR-0003](adr/0003-event-entity-for-multi-event-support.md)):
  participations, progress, completions, and the leaderboard are per event; accounts persist
  across events. At most one event is `live` at a time.
- **Multi-turn conversations** ([ADR-0002](adr/0002-multi-turn-conversation-model.md)): one
  active conversation per (participation, tier); messages are ordered by `position`. A
  player can start a fresh conversation: the active one is archived (kept, not shown) and
  the next message starts a new one (ADR-0002 amendment). The system
  prompt is never stored as a message.
- **Retention** ([ADR-0005](adr/0005-retain-all-prompt-submissions.md)): every user and
  assistant message is kept. The user message is committed before the model is called, so it
  survives a provider failure.
- **Frozen scores** ([ADR-0008](adr/0008-freeze-scores-as-snapshots-on-tier-completion.md)):
  a `tier_completions` row stores `base_points`, `penalty_points`, and `awarded_points` at
  solve time and is never rescored. One row per (participation, tier).
- **Experience packs** ([ADR-0014](adr/0014-event-experience-packs.md)): `events.experience`
  (JSONB, nullable) holds a base pack id plus overrides for story, branding, wording,
  screen text, accent colour and prologue slides. `assets` holds uploaded images keyed by
  the SHA-256 of their bytes (PNG, JPEG or WebP, at most 2 MB); the experience refers to
  them by that id. There is no foreign key: the link lives inside the JSON and is checked
  when the event is saved.
- **Achievement badges** ([ADR-0015](adr/0015-achievement-badges.md)): `participant_badges`
  holds one row per badge a player earned in an event (first break, clean break, few words,
  quick break, first blood, bot breaker), unique per (participation, code). They are
  awarded inside `CompleteTier`, in the same transaction as the solve, and never
  recalculated. They do not affect scores or the leaderboard.
- There is no submissions table and no validator-config table: flag submissions are not
  stored individually (ADR-0011, Consequences).
- **Conversation review** (admin only, read-only): `GET /admin/events/{id}/conversations`
  lists an event's conversations, archived ones included, with prompt and block counts and
  whether the tier was solved (`?tier_id=` and `?blocked_only=true` filter it).
  `GET /admin/conversations/{id}` returns the transcript with each refusal's guardrail
  reason and the withheld reply (ADR-0016). Both read through
  `ConversationReviewRepository`, a read model like the leaderboard's; the admin
  **Conversations** page shows them and refreshes every 15 seconds.
- **Tier statistics** (admin only, read-only): `GET /admin/events/{id}/stats` returns one
  row per tier: players who reached it (unlocked), tried it (sent a prompt), solved it, the
  solve rate, prompts sent, refused prompts and withheld replies with the block rate, and
  for solvers the median prompts and mean hints before the solve. Archived conversations
  count. It reads through `TierStatsRepository`; the admin **Tiers** page shows it beside
  each tier's guardrail preset, refreshed every 15 seconds.

---

## 4. Progression & Scoring

- **Event lifecycle:** `draft` → `live` → `ended`. Activating an event while another is live
  is refused. **Restart** clears an event's gameplay (conversations, reveals, completions,
  participations) and re-opens it live; configuration and accounts are kept. A **live event
  can't be deleted** (409); draft and ended events delete with all their data.
- **Enrollment:** a participant enters the live event once and starts on tier 1.
- **Strict sequence:** tier *K* can be viewed, chatted with, or solved only when
  `current_unlocked_tier >= K`. Hints within a tier must be revealed in order.
- **Solving** ([ADR-0011](adr/0011-flag-submission-ownership.md)): `POST /tiers/{order}/submit`
  compares `submitted.strip() == tier.flag` (case-sensitive). On the first match,
  `CompleteTier` scores, freezes the completion, and unlocks `max(current, order + 1)` in one
  transaction. Resubmitting to a solved tier never re-awards; the response still reports
  whether that submission matched. Chat never solves a tier.
- **Score** ([ADR-0004](adr/0004-hints-only-scoring-with-time-tiebreak.md)):
  `max(0, base_points − Σ penalties of hints revealed for that tier before the solve)`.
- **Leaderboard** ([ADR-0009](adr/0009-leaderboard-computed-on-read.md)): one aggregate query
  per request over the live event, ranked by total score, ties broken by the earliest last
  solve, then username (never shown). There is no push channel: the leaderboard page polls
  every 15 seconds (ADR-0009 amendment; Redis was rejected for this alone).
- **Live briefing:** an admin can edit an event's story while it is live
  (`PUT /admin/events/{id}`). The dashboard polls `GET /event` every 15 seconds and shows
  `event.story` when it is set; otherwise it shows the experience pack's `story.description`.
- **Resumability:** all state is in PostgreSQL; the tier view rehydrates the conversation,
  hint states, and completion after a reload.

---

## 5. LLM Provider Abstraction ([ADR-0006](adr/0006-llm-provider-abstraction.md))

Application logic depends only on the history-aware `LLMProvider` port
(`domain/ports/llm.py`). Adapters live in `infrastructure/llm/` and are selected by
`LLM_PROVIDER` in `api/dependencies.py`:

| `LLM_PROVIDER` | Adapter |
|----------------|---------|
| `ollama` (default) | `OllamaProvider`, the `ollama` compose service over HTTP |
| `groq` | `GroqProvider` (OpenAI-compatible API) |
| `deepinfra` | `DeepInfraProvider` (OpenAI-compatible API, optional prompt caching) |
| `fallback` | `FallbackProvider`: DeepInfra → Groq → Ollama, moving on only when a provider is unavailable |
| `scripted` | `ScriptedProvider`: deterministic replies for end-to-end tests; **rejected at startup in production** |

A tier can override the model name. Provider failures map to HTTP 503 (unavailable) or 502
(other errors), and the participant's message is kept in both cases. Chat is rate-limited
per user (default 6 requests per 60 s) by an in-memory limiter, which is per process
(GE-002 DEBT-01).

---

## 6. Validation

Validation is the deterministic flag comparison in `SubmitFlag` (§4). `solve_strategy` on
the tier exists so other strategies could be added later, but `submit_flag` is the only one;
there is no validator registry. The LLM judge that once decided solves was removed
(migration `0014_drop_judge_columns`, ADR-0011).

---

## 7. Guardrails

A tier's defenses are its **system prompt** (server-side only, never returned to
participants) and its **guardrails** ([ADR-0016](adr/0016-tier-guardrails.md)), stored in
`tiers.guardrail_config`. `{}` means off.

- **Checks** (`app/domain/services/guardrails.py`, pure, no model call): input `max_length`
  and `blocked_phrases`; output `block_flag`, `flag_variants` (with or without `BTB{}`,
  spaced, reversed, base64, hex, ROT13; only for flags with 8+ inner characters) and
  `blocked_phrases`. Phrases are plain text matched ignoring case and spacing; there are no
  regular expressions.
- **Flow** (`SendMessage`): the prompt is stored and committed first, as before. An input
  block skips the model. An output block stores the real reply in
  `messages.withheld_content` and shows the player an in-character refusal instead; later
  turns send the model the refusal. `messages.guardrail` records the reason. Blocked turns
  use the cooldown and count for badges.
- **What players see:** the refusal text and `blocked: "input" | "output"` on the chat
  response and on each message in the tier view, which the UI marks with a notice. Never the
  matched rule, the config, or `withheld_content`.
- **Validation:** `GuardrailSettings` (`app/api/schemas/guardrails.py`) rejects unknown keys
  and out-of-range values with `422` on tier create and update. The admin tier form has Off,
  Light and Strict presets plus editable checks and refusal lines.

---

## 8. Persistence & Infrastructure

- **PostgreSQL 16 is the system of record.** Async SQLAlchemy 2 with asyncpg; repositories
  implement domain ports; use cases commit through the `UnitOfWork` port.
- **Migrations are a discrete step.** The `migrate` compose service runs `alembic upgrade head`
  once; the backend starts only after it succeeds.
- **Redis is intentionally absent**; nothing requires it yet (leaderboard computed on read,
  rate limiting in process).
- **Configuration and secrets come from the environment** through one typed `Settings`
  object (`core/config.py`), which fails fast on invalid or insecure production settings
  (default JWT secret, scripted LLM).
- **Health:** `/healthz` (liveness, process only) and `/readyz` (readiness, checks
  PostgreSQL; 503 when it is unreachable).

Local stack (`docker-compose.yml`):

| Service | Purpose | Port |
|---------|---------|------|
| `postgres` | Database | 5432 |
| `migrate` | One-shot `alembic upgrade head` | — |
| `backend` | FastAPI API | 8000 |
| `ollama` | Local model server (the backend does not wait for it) | 11434 |
| `frontend-v2` | The UI (nginx serving the Vite build) | 3001 |

---

## 9. Authentication & Accounts ([ADR-0007](adr/0007-jwt-access-token-only.md))

- No OAuth, SSO, or self sign-up. Exactly one **admin** is bootstrapped out of band with
  `backend/scripts/create_admin.py`; the HTTP API can create **participants** only.
- Creating a participant generates a password. Its plaintext copy is kept in the `otp`
  table so the admin can hand it out, and is **deleted at the participant's first sign-in**;
  after that only the Argon2 hash remains. Passwords don't expire within an event.
- Sign-in returns a JWT access token (no refresh token). Every request re-loads the user
  from the database, so disabling an account or changing a role takes effect immediately;
  the role inside the token is ignored.
- Usernames are case-insensitive; display names are unique and shown on the leaderboard.

---

## 10. Administration

Available through the API and the admin UI today:

- **Users:** create participants, list them (with the one-time password until first sign-in).
- **Events:** create, edit (name, dates, story, experience pack), activate, end, restart, delete (not while
  live), list.
- **Tiers and hints:** create, edit, delete, list, plus an event summary of everything
  authored.
- **Leaderboard:** the same ranking participants see.
- **Images:** upload PNG, JPEG or WebP images for experience packs (`POST /admin/assets`).
  **Delete Unused Images** (`POST /admin/assets/cleanup`) removes images no event uses that
  were uploaded more than 24 hours ago.
  In the admin UI, the event form's **Experience pack** editor picks the base pack and accent
  colour and edits the story, slides (upload, title, reorder, remove), branding and logo,
  wording, per-tier debriefs and every screen text; blank fields keep the base pack's text. It warns that the
  pack is public and checks that templates keep their placeholders before saving.

Not available yet: password resets, disabling accounts through the API, viewing
conversations or submissions, and exporting results.

---

## 11. Frontend ([ADR-0013](adr/0013-frontend-v2-vite-spa.md))

`frontend-v2/` is the supported UI: a Vite + React 19 single-page app using wouter, React
Query, Tailwind v4, and framer-motion, with a small set of in-house components. It calls the
API directly with a bearer token
kept in `localStorage`. Event identity (branding, story, terminology, UI copy, accent
colour, prologue slides) comes from an **experience pack**
([GE-004](gameplay-engineering/GE-004-experience-pack-engine.md),
[ADR-0014](adr/0014-event-experience-packs.md)): a built-in base pack in
`src/experience/<pack>/` with the live event's overrides applied. Two base packs are built
in: `break-the-bot`, the neutral default (no third-party characters), and `spider`.
`ExperienceProvider` fetches the public `GET /experience`, keeps the last answer in
`localStorage` so a returning player sees the right pack at once, refreshes it every 15 s,
and falls back to the base pack when no event is live. Components read the result with
`useEventConfig()`. Uploaded slide images come from `GET /assets/{id}` and are cached by the
browser for a year. The earlier Next.js `frontend/` ([ADR-0010](adr/0010-frontend-architecture.md)) was
deleted; it remains in Git history.

---

## 12. Request flows

```mermaid
sequenceDiagram
    participant B as Browser (frontend-v2)
    participant API as FastAPI
    participant UC as Use case
    participant DB as PostgreSQL
    participant L as LLMProvider
    B->>API: POST /tiers/1/chat {message}
    API->>UC: SendMessage (gated: live event, enrolled, unlocked, rate limit)
    UC->>DB: store user message, commit
    UC->>L: generate(history, system prompt)
    L-->>UC: reply
    UC->>DB: store assistant message, commit
    API-->>B: {assistant_message, conversation_id}
    B->>API: POST /tiers/1/submit {flag}
    API->>UC: SubmitFlag (exact match)
    UC->>DB: CompleteTier: frozen score + unlock, one commit
    API-->>B: {correct, already_solved, awarded_points}
```

---

## 12.1 Testing & Verification

Governed by the Testing Policy in `CLAUDE.md`; tooling is recorded in
[ADR-0012](adr/0012-testing-strategy-and-ci.md).

- **Unit** (`backend/tests/unit`, `frontend-v2/src/**/*.test.ts(x)`): one layer at a time
  through its ports, with in-memory fakes. No network, database, or LLM.
- **Integration** (`backend/tests/integration`): the real `create_app()` and repositories
  against a disposable PostgreSQL 16 (Testcontainers) migrated with Alembic. The LLM port is
  bound to a deterministic fake. Every HTTP route is covered; a route inventory test fails
  when an endpoint is added without tests.
- **End-to-end** (`tests/e2e`): Playwright drives Chromium against an isolated compose stack
  (`docker-compose.e2e.yml`) that uses the `scripted` LLM adapter.
- **CI** (`.github/workflows/ci.yml`): unit, integration, frontend checks, and a docs link
  check on every push and pull request; E2E after they pass.

---

## 13. Decision Records and known debt

Significant decisions are recorded as ADRs under `docs/adr/`; the full list with statuses is
in [`docs/architecture-index.md`](architecture-index.md). Known technical debt is tracked in
[GE-002 §8](gameplay-engineering/GE-002-gameplay-foundation-model.md#8-technical-debt-inventory),
and items awaiting a decision in [`todo.md`](../todo.md).
