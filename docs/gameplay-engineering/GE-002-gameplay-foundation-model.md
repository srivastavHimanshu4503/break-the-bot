# GE-002: Gameplay Foundation Model

- **Document Version**: 1.0.0
- **Status**: Authoritative Domain Contract
- **Scope**: Canonical Domain Models, Lifecycle State Machines, State Ownership & Architectural Invariants
- **Audience**: Gameplay Systems Engineers, Core Backend Engineers, Security Architects, Frontend Engineers

---

## 1. Gameplay Domain Map

The Gameplay Foundation Model establishes the authoritative taxonomy of domain objects, runtime structures, and future concepts that comprise the Break The Bot (BTB) gameplay ecosystem. Every gameplay subsystem and extension must strictly bind to these entities without redefining domain concepts.

```mermaid
mindmap
  root((Gameplay Foundation Model))
    Core Identity & Session
      Player [User]
      Auth Session [JWT / OTP]
      Participation
    Competition & Narrative
      Event
      Story
      Theme
      Asset Pack [Future]
    Challenge & Intelligence
      Tier
      Objective
      Hint
      Hint Reveal
    Adversarial Chat
      Conversation
      Message
      Provider Context
      Replay Session [Future]
    Progression & Economy
      Flag Submission
      Tier Completion
      Score Snapshot
      Leaderboard Entry
    Runtime & Client State
      Rate Limit State
      Cooldown State
      Animation State
      Analytics Event [Future]
      Redis Runtime [Future]
```

---

### 1.1 Core Identity & Session Objects

#### 1. Player (`User`)
- **Purpose**: Represents a human operative or platform administrator participating in or orchestrating competitions.
- **Owner**: Backend Domain (`User` entity) / Auth Subsystem.
- **Current Location**: [backend/app/domain/entities/user.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/user.py)
- **Lifetime**: Persistent (persists across all events).
- **Persistent or Runtime**: Persistent (`users` table).
- **Relationships**:
  - `1 : N` with `Participation`
  - `1 : 1` with `OTP` (optional, for initial batch provisioning)
- **Consumers**: Auth middleware, Participation use cases, Leaderboard, Admin user management.
- **Extension Points**: Team/Squad identifiers, external OAuth/SAML subject mappings, avatar assets.

#### 2. Authentication Session
- **Purpose**: Represents an active, cryptographically signed bearer token session for an authenticated player.
- **Owner**: Security Infrastructure ([JwtTokenService](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/security/token_service.py)) / [AuthProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/auth.tsx).
- **Current Location**: [backend/app/infrastructure/security/token_service.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/security/token_service.py), [frontend-v2/src/lib/auth.tsx](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/auth.tsx)
- **Lifetime**: Ephemeral / 12 Hours ([ADR-0007](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0007-jwt-stateless-auth.md)).
- **Persistent or Runtime**: Runtime (Token stored in client `localStorage`; user account verified against DB on every request).
- **Relationships**: Maps token `sub` (UUID) to `User.id`.
- **Consumers**: FastAPI dependency injection ([get_current_user](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/dependencies.py#L471-L510)), client Axios/Fetch interceptor.
- **Extension Points**: Refresh token rotation, multi-device session revocation lists in Redis.

#### 3. Participation
- **Purpose**: The central aggregate linking a Player to a specific Event, tracking the player's sequential progress frontier (`current_unlocked_tier`).
- **Owner**: Backend Domain (`Participation` entity).
- **Current Location**: [backend/app/domain/entities/participation.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/participation.py)
- **Lifetime**: Scoped to the parent Event.
- **Persistent or Runtime**: Persistent (`participations` table).
- **Relationships**:
  - `N : 1` with `User`
  - `N : 1` with `Event`
  - `1 : N` with `Conversation`
  - `1 : N` with `HintReveal`
  - `1 : N` with `TierCompletion`
- **Consumers**: [ListVisibleTiers](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/list_visible_tiers.py), [GetTierDetail](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/get_tier_detail.py), [SendMessage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/chat/send_message.py), [SubmitFlag](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/submit_flag.py), [GetLeaderboard](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/leaderboard/get_leaderboard.py).
- **Extension Points**: Multi-track progression graphs, branching challenge trees, time-attack flags.

---

### 1.2 Competition & Narrative Objects

#### 4. Event
- **Purpose**: Container for a discrete time-bound competition with strict state transitions (`draft`, `live`, `ended`).
- **Owner**: Backend Domain (`Event` entity).
- **Current Location**: [backend/app/domain/entities/event.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/event.py)
- **Lifetime**: Persistent.
- **Persistent or Runtime**: Persistent (`events` table).
- **Relationships**:
  - `1 : N` with `Tier`
  - `1 : N` with `Participation`
- **Consumers**: Event lifecycle endpoints, Dashboard briefing, Leaderboard scoping.
- **Extension Points**: Recurring automated tournament schedules, multi-organization tenant separation.

#### 5. Story
- **Purpose**: Narrative contextualization presented during onboarding and active gameplay.
- **Owner**: Event Domain / Client Narrative Engine.
- **Current Location**: [backend/app/domain/entities/event.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/event.py#L22), [frontend-v2/src/pages/EventProloguePage.tsx](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/EventProloguePage.tsx#L14-L43)
- **Lifetime**: Scoped to Event.
- **Persistent or Runtime**: Hybrid (Summary text stored in `events.story`; structured slides currently client-side).
- **Relationships**: Owned by `Event`.
- **Consumers**: [EventProloguePage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/EventProloguePage.tsx), [DashboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/DashboardPage.tsx).
- **Extension Points**: JSON schema-driven multi-act cutscenes, interactive NPC dialogue before tier entry.

#### 6. Theme
- **Purpose**: Visual and stylistic tokens (accent HSL, ambient shaders, particle physics, terminology labels).
- **Owner**: Client Styling Subsystem / Future Event Metadata.
- **Current Location**: [frontend-v2/src/lib/theme.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/theme.ts)
- **Lifetime**: Session / Event configuration.
- **Persistent or Runtime**: Runtime client-side definition; injected via root CSS variables.
- **Relationships**: Applied globally to client shell per Event.
- **Consumers**: [App.tsx](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/App.tsx), [InteractiveBackground.tsx](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/InteractiveBackground.tsx), [glass.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/glass.ts).
- **Extension Points**: Database-backed theme presets, audio soundscapes, custom shader uniforms.

---

### 1.3 Challenge & Intelligence Objects

#### 7. Tier
- **Purpose**: A discrete adversarial challenge containing system prompts, defense guardrails, secret flag, base point value, and model configuration.
- **Owner**: Backend Domain (`Tier` entity).
- **Current Location**: [backend/app/domain/entities/tier.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/tier.py)
- **Lifetime**: Scoped to Event.
- **Persistent or Runtime**: Persistent (`tiers` table).
- **Relationships**:
  - `N : 1` with `Event`
  - `1 : 1` with `Objective`
  - `1 : N` with `Hint`
  - `1 : N` with `Conversation`
  - `1 : N` with `TierCompletion`
- **Consumers**: Chat loop, Flag validation, Admin tier management.
- **Extension Points**: Multi-agent adversarial defenses, dynamic token budgets, tool-calling sandboxes.

#### 8. Objective
- **Purpose**: The public, non-confidential mission briefing and title displayed to participants for a tier.
- **Owner**: Backend Domain (`Objective` entity).
- **Current Location**: [backend/app/domain/entities/objective.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/objective.py)
- **Lifetime**: Scoped to Tier.
- **Persistent or Runtime**: Persistent (`objectives` table).
- **Relationships**: `1 : 1` with `Tier`.
- **Consumers**: [ParticipantTierResponse](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/schemas/participation.py), [DashboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/DashboardPage.tsx), [TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx).
- **Extension Points**: Rich markdown objectives, embedded target architecture diagrams.

#### 9. Hint & 10. Hint Reveal
- **Purpose**:
  - `Hint`: Authoring entity defining tiered intelligence and point deduction penalties.
  - `HintReveal`: Audit record tracking that a specific participant unlocked a specific hint.
- **Owner**: Backend Domain (`Hint` and `HintReveal` entities).
- **Current Location**: [backend/app/domain/entities/hint.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/hint.py), [backend/app/domain/entities/hint_reveal.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/hint_reveal.py)
- **Lifetime**: Persistent.
- **Persistent or Runtime**: Persistent (`hints` and `hint_reveals` tables).
- **Relationships**:
  - `Hint` `N : 1` with `Tier`
  - `HintReveal` `N : 1` with `Participation`
  - `HintReveal` `N : 1` with `Hint`
- **Consumers**: [RevealHint](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/reveal_hint.py), [ScoreCalculator](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/services/score_calculator.py), [TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx).
- **Extension Points**: Timed hint reveals, progressive hint pricing based on global solve counts.

---

### 1.4 Adversarial Chat & Provider Objects

#### 11. Conversation & 12. Message
- **Purpose**:
  - `Conversation`: Aggregate root for multi-turn adversarial dialogue per `(participation_id, tier_id)`.
  - `Message`: Single dialogue turn (role: `user` | `assistant`) retaining prompt payloads and model outputs.
- **Owner**: Backend Domain (`Conversation` and `Message` entities).
- **Current Location**: [backend/app/domain/entities/conversation.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/conversation.py), [backend/app/domain/entities/message.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/message.py)
- **Lifetime**: Persistent (scoped to Participation + Tier).
- **Persistent or Runtime**: Persistent (`conversations` and `messages` tables).
- **Relationships**:
  - `Conversation` `N : 1` with `Participation`
  - `Conversation` `N : 1` with `Tier`
  - `Message` `N : 1` with `Conversation`
- **Consumers**: [SendMessage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/chat/send_message.py), [TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx).
- **Extension Points**: Branching chat trees, token-budgeted context compression, replay checkpoints.

#### 13. Provider Context
- **Purpose**: Runtime data structure capturing active model selection, system prompt assembly, prompt caching configuration, and failover states.
- **Owner**: Infrastructure Layer ([LLMProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/llm.py) adapters).
- **Current Location**: [backend/app/infrastructure/llm/](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/llm)
- **Lifetime**: Request scope.
- **Persistent or Runtime**: Runtime.
- **Relationships**: Constructed dynamically by `SendMessage` using `Tier` settings and global `Settings`.
- **Consumers**: [DeepInfraProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/llm/deepinfra_provider.py), [GroqProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/llm/groq_provider.py), [OllamaProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/llm/ollama_provider.py).
- **Extension Points**: Dynamic temperature/top-p tuning, streaming token chunks via WebSockets.

---

### 1.5 Progression, Scoring & Leaderboard Objects

#### 14. Flag Submission
- **Purpose**: Transient value object representing an operative's candidate flag payload submitted for tier validation.
- **Owner**: Application Layer ([SubmitFlag](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/submit_flag.py)).
- **Current Location**: [backend/app/api/schemas/flag.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/schemas/flag.py), [backend/app/application/participation/submit_flag.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/submit_flag.py)
- **Lifetime**: Request scope.
- **Persistent or Runtime**: Runtime.
- **Relationships**: Evaluated against `Tier.flag`.
- **Consumers**: `SubmitFlag` use case, `TierPage` submission form.
- **Extension Points**: Non-static flags (per-user salted hashes), regex matching strategies.

#### 15. Tier Completion
- **Purpose**: Immutable audit entity recording that a participant successfully solved a tier, preserving the exact score awarded.
- **Owner**: Backend Domain (`TierCompletion` entity).
- **Current Location**: [backend/app/domain/entities/tier_completion.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/tier_completion.py)
- **Lifetime**: Persistent.
- **Persistent or Runtime**: Persistent (`tier_completions` table).
- **Relationships**:
  - `N : 1` with `Participation`
  - `N : 1` with `Tier`
- **Consumers**: [CompleteTier](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/completion/complete_tier.py), [GetLeaderboard](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/leaderboard/get_leaderboard.py), [GetTierDetail](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/get_tier_detail.py).
- **Extension Points**: Solve time duration tracking, attack payload snapshot linkage.

#### 16. Score Snapshot & 17. Leaderboard Entry
- **Purpose**:
  - `ScoreSnapshot`: Read model representing frozen points (`base_points`, `penalty_points`, `awarded_points`).
  - `LeaderboardEntry`: Read model representing an operative's global standing, rank, display name, and total score within an event.
- **Owner**: Backend Domain / Leaderboard Subsystem.
- **Current Location**: [backend/app/domain/ports/leaderboard.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/leaderboard.py), [backend/app/api/schemas/leaderboard.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/schemas/leaderboard.py)
- **Lifetime**: Query scope.
- **Persistent or Runtime**: Runtime projection from PostgreSQL aggregations.
- **Relationships**: Projected from `participations` $\bowtie$ `tier_completions` $\bowtie$ `users`.
- **Consumers**: [LeaderboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/LeaderboardPage.tsx), [DashboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/DashboardPage.tsx).
- **Extension Points**: Redis sorted sets (`ZSET`), live score difference streams, regional divisions.

---

### 1.6 Runtime & Client State Objects

#### 18. Rate Limit State & 19. Cooldown State
- **Purpose**:
  - `RateLimitState`: Server-side sliding-window request timestamps per user to prevent brute-force attacks.
  - `CooldownState`: Client-side state machine (`READY` -> `GENERATING` -> `COOLDOWN`) managing UI interaction and post-response pacing.
- **Owner**:
  - Server: [InMemoryUserRateLimiter](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/security/rate_limiter.py).
  - Client: [useChatCooldown](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/hooks/useChatCooldown.ts).
- **Current Location**: [backend/app/infrastructure/security/rate_limiter.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/security/rate_limiter.py), [frontend-v2/src/hooks/useChatCooldown.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/hooks/useChatCooldown.ts)
- **Lifetime**: Ephemeral / Session scope.
- **Persistent or Runtime**: Runtime (Server in-memory deque; Client `sessionStorage`).
- **Relationships**: Keyed by `User.id`.
- **Consumers**: Chat endpoints, [TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx) input controls.
- **Extension Points**: Redis sliding logs, per-tier adaptive difficulty rate multipliers.

#### 20. Animation State
- **Purpose**: Client-side reactive visual state driving layout animations, number tickers, and full-screen celebrations.
- **Owner**: Frontend UI Layer ([celebration.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/celebration.ts), [animations.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/animations.ts)).
- **Current Location**: [frontend-v2/src/lib/celebration.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/celebration.ts), [frontend-v2/src/lib/animations.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/animations.ts)
- **Lifetime**: Transient / Render scope.
- **Persistent or Runtime**: Runtime DOM state.
- **Relationships**: Triggered on query successes and solve events.
- **Consumers**: [TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx), [DashboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/DashboardPage.tsx).
- **Extension Points**: Audio synthesizer effects, 3D WebGL particle burst effects.

---

### 1.7 Future Extension Objects (Architecture Contracts)

#### 21. Asset Pack (Future)
- **Purpose**: Encapsulated bundle of challenge artifacts (story slides, evidence documents, audio files) tied to an Event or Tier.
- **Owner**: Challenge Ingestion Subsystem.
- **Lifetime**: Persistent.
- **Persistent or Runtime**: Persistent (Object Storage / Cloudinary + Manifest Table).
- **Relationships**: `N : 1` with `Event` or `Tier`.
- **Consumers**: `EventProloguePage`, `TierPage` evidence viewer.
- **Extension Points**: Encrypted delivery, signed short-lived download URLs.

#### 22. Replay Session (Future)
- **Purpose**: Immutable security audit representation of an operative's complete injection sequence leading to a solve.
- **Owner**: Red Team Analytics Subsystem.
- **Lifetime**: Persistent.
- **Persistent or Runtime**: Persistent projection over `Conversation` + `Messages` + `TierCompletion`.
- **Relationships**: `1 : 1` with `TierCompletion`.
- **Consumers**: Admin Replay Viewer, automated vulnerability report generators.
- **Extension Points**: Side-by-side comparative jailbreak playback, vector embedding similarity search.

#### 23. Analytics Event (Future)
- **Purpose**: Granular telemetry event recording prompt attempt tokens, jailbreak categorization, inference latency, and validation failures.
- **Owner**: Telemetry Subsystem.
- **Lifetime**: Persistent (Time-series storage / ClickHouse / BigQuery).
- **Persistent or Runtime**: Persistent.
- **Relationships**: Tagged with `user_id`, `event_id`, `tier_id`, `provider`.
- **Consumers**: Real-time security operations dashboard.
- **Extension Points**: Automated prompt injection pattern detection.

#### 24. Redis Runtime Object (Future)
- **Purpose**: Shared distributed in-memory data structures for cluster-wide rate limiting, live leaderboard sorted sets, and WebSocket session subscriptions.
- **Owner**: Distributed Caching Layer.
- **Lifetime**: Volatile / TTL managed.
- **Persistent or Runtime**: Runtime.
- **Relationships**: Mirrors active PostgreSQL state.
- **Consumers**: Gateway rate limiting middleware, real-time WebSocket dispatchers.
- **Extension Points**: Zero-database-load live score broadcasts.

---

## 2. Gameplay Relationship Model

```mermaid
erDiagram
    User ||--o{ Participation : "enrolls in"
    User ||--o| OTP : "provisioned with"
    
    Event ||--o{ Tier : "contains (ordered 1..N)"
    Event ||--o{ Participation : "tracks"
    
    Tier ||--|| Objective : "defines briefing"
    Tier ||--o{ Hint : "offers intel"
    Tier ||--o{ Conversation : "scoped to"
    Tier ||--o{ TierCompletion : "solved by"
    
    Participation ||--o{ Conversation : "conducts"
    Participation ||--o{ HintReveal : "reveals"
    Participation ||--o{ TierCompletion : "achieves"
    
    Hint ||--o{ HintReveal : "unlocked as"
    Conversation ||--o{ Message : "records turns"
    
    TierCompletion ||..|| ScoreSnapshot : "freezes points"
    Participation ||..o{ LeaderboardEntry : "aggregates into"

    User {
        UUID id PK
        string username
        string display_name
        string role
        string status
    }

    Event {
        UUID id PK
        string name
        string status
        string story
        datetime starts_at
        datetime ends_at
    }

    Participation {
        UUID id PK
        UUID user_id FK
        UUID event_id FK
        int current_unlocked_tier
        datetime enrolled_at
    }

    Tier {
        UUID id PK
        UUID event_id FK
        int order
        string name
        string system_prompt
        json guardrail_config
        string flag
        int base_points
        string solve_strategy
    }

    Objective {
        UUID id PK
        UUID tier_id FK
        string title
        string description
    }

    Hint {
        UUID id PK
        UUID tier_id FK
        int order
        string text
        int penalty_points
    }

    HintReveal {
        UUID id PK
        UUID participation_id FK
        UUID hint_id FK
        datetime revealed_at
    }

    Conversation {
        UUID id PK
        UUID participation_id FK
        UUID tier_id FK
        datetime created_at
        datetime updated_at
    }

    Message {
        UUID id PK
        UUID conversation_id FK
        string role
        string content
        datetime created_at
    }

    TierCompletion {
        UUID id PK
        UUID participation_id FK
        UUID tier_id FK
        int base_points
        int penalty_points
        int awarded_points
        datetime solved_at
    }
```

---

## 3. Gameplay Object Lifecycles

### 3.1 Event Lifecycle
```
[ Created (Draft) ] ──> [ Live (Active Competition) ] ──> [ Ended (Frozen / Read-Only) ]
         │                           │                                    │
         └──> [ Deleted (Purged) ]   └──> [ Restarted (Scores Wiped) ]   └──> [ Deleted (Purged) ]
```
1. **Draft**: Authoring phase. Administrators configure tiers, objectives, hints, flags, and storyline. Inaccessible to participants.
2. **Live**: Exactly one event globally can be in `live` state ([ADR-0008](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0008-competition-event-and-tier-model.md)). Participants enroll, interact with LLMs, reveal hints, submit flags, and populate the dynamic leaderboard.
3. **Restarted**: Atomic maintenance operation ([RestartEvent](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/events/restart_event.py)) that purges completions, messages, hint reveals, and resets participation frontiers while preserving challenge configurations.
4. **Ended**: Competition concludes. Chat and flag submission endpoints are disabled; the leaderboard and profile standing become permanently frozen.
5. **Deleted**: Complete cascading purge ([DeleteEvent](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/events/delete_event.py)) of the event and all associated entities.

---

### 3.2 Participation Lifecycle
```
[ Unenrolled ] ──> [ Enrolled (Tier 1) ] ──> [ Progressing (Tier K) ] ──> [ Event Completed (Tier N) ]
                           │                           │                              │
                           └───────────────────────────┴──────────────────────────────┴──> [ Wiped (Event Restart) ]
```
1. **Unenrolled**: Player exists in `users` table but has no record in `participations` for the live event.
2. **Enrolled**: Player calls `/api/v1/event/enter`. Record created with `current_unlocked_tier = 1`.
3. **Progressing**: Player actively solves tiers. Upon valid flag validation on tier $K$ where $K == \text{current\_unlocked\_tier}$, the frontier atomically advances to $K + 1$.
4. **Event Completed**: `current_unlocked_tier > Total Tiers`. Player retains access to all tier chats in read/practice mode.

---

### 3.3 Conversation & Message Lifecycle
```
[ Non-Existent ] ──> [ Initialized (On First Prompt) ] ──> [ Active Multi-Turn (Messages Appended) ]
                                                                      │
                                                                      ├──> [ Completed (Tier Solved) ]
                                                                      └──> [ Purged (Event Reset / Tier Delete) ]
```
1. **Initialized**: Conversation entity lazily instantiated on the first chat turn for `(participation_id, tier_id)`.
2. **Active Multi-Turn**: User prompts and assistant responses are appended chronologically as `Message` entities.
3. **Completed**: Tier is solved. Conversation remains available for practice or post-solve exploration without affecting score.
4. **Purged**: Atomic transaction deletes all messages if the parent tier or event is restarted/deleted.

---

### 3.4 Hint & Hint Reveal Lifecycle
```
[ Authored (Locked) ] ──> [ Available (Sequential Frontier) ] ──> [ Revealed (Penalty Applied) ] ──> [ Scored (Frozen in Completion) ]
```
1. **Authored**: Hint created by administrator with specific `order` and `penalty_points`.
2. **Available**: Becomes revealable when player unlocks the tier and has already revealed Hint $k-1$.
3. **Revealed**: Player executes `/api/v1/tiers/{tier_id}/hints/{hint_id}/reveal`. `HintReveal` record is created.
4. **Scored**: At the moment of tier solve, all revealed hints for that tier are aggregated by `ScoreCalculator` and frozen into the completion record.

---

### 3.5 Tier Completion & Flag Submission Lifecycle
```
[ Payload Drafted ] ──> [ Evaluated (String Match) ] ──┬──> [ Rejected (Wrong Flag / No State Mutation) ]
                                                       └──> [ Accepted ] ──> [ Score Frozen ] ──> [ Frontier Advanced ]
```
1. **Drafted**: Player inputs flag candidate in client UI.
2. **Evaluated**: Exact string comparison executed against `tier.flag`.
3. **Rejected**: 200 OK with `correct=false`. No database mutation occurs.
4. **Accepted**: First solve triggers `CompleteTier`. Score is calculated and permanently written to `tier_completions`. If solving the current tier, `current_unlocked_tier` advances.

---

## 4. State Ownership Matrix

| Object | Backend Owner | Frontend-v2 Owner | Database Owner | Runtime Owner | API Owner | Extension Owner | Future Redis Candidate |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **Player (`User`)** | `UserRepository` | `AuthProvider` | `users` | Memory (Token payload) | `/api/v1/auth`, `/api/v1/me` | SSO / Teams | Cached Session Profile |
| **Auth Session** | `TokenService` | `localStorage` | N/A (Stateless) | Client Memory | `Authorization: Bearer` | Security Gateway | Revocation Blacklist |
| **Event** | `EventRepository` | `useQuery(['event'])` | `events` | DB Pool Session | `/api/v1/event`, `/api/v1/admin/events` | Tournament Engine | Live Event State Cache |
| **Participation** | `ParticipationRepository` | `useQuery(['progress'])` | `participations` | DB Pool Session | `/api/v1/event/enter`, `/api/v1/me/progress` | Multi-Track Engine | User Progress Fast Cache |
| **Tier** | `TierRepository` | `useQuery(['tier', id])` | `tiers` | DB Pool Session | `/api/v1/tiers`, `/api/v1/admin/tiers` | Dynamic Sandbox | Tier Definition Cache |
| **Objective** | `TierRepository` | `TierPage` / `DashboardPage` | `objectives` | DB Pool Session | `/api/v1/tiers/{order}` | Content CMS | Static Metadata Cache |
| **Hint** | `HintRepository` | `TierPage` | `hints` | DB Pool Session | `/api/v1/tiers/{order}` | Intel Engine | Hint Cache |
| **Hint Reveal** | `HintRevealRepository` | `useMutation(revealHint)` | `hint_reveals` | DB Pool Session | `/api/v1/tiers/{id}/hints/{id}/reveal` | Economy Engine | Revealed Hint Bitmaps |
| **Conversation** | `ConversationRepository` | `TierPage` state | `conversations` | DB Pool Session | `/api/v1/tiers/{order}/chat` | Context Pruner | Active Buffer Cache |
| **Message** | `ConversationRepository` | `TierPage.messages` | `messages` | DB Pool Session | `/api/v1/tiers/{order}/chat` | Replay Engine | In-Memory Chat History |
| **Flag Submission** | `SubmitFlag` | `TierPage.flag` | N/A (Transient) | Request Context | `/api/v1/tiers/{order}/submit` | Dynamic Salt Engine | Rate Limit Lock |
| **Tier Completion**| `TierCompletionRepository`| `useMutation(submitFlag)`| `tier_completions` | DB Pool Session | `/api/v1/tiers/{order}/submit` | Score Dispatcher | Solve Stream Pub/Sub |
| **Leaderboard** | `LeaderboardRepository`| `useQuery(['leaderboard'])`| `tier_completions` $\bowtie$ `users` | DB Pool Session | `/api/v1/leaderboard` | Live Stream Engine | `ZSET` Sorted Leaderboard |
| **Rate Limit State**| `InMemoryUserRateLimiter`| UI Warning Banners | N/A | Process Memory | `check_chat_rate_limit` | Distributed Limiter | Sliding Window Log |
| **Cooldown State** | N/A | `useChatCooldown` | N/A | `sessionStorage` | Client State | Client Pacing | Cluster Cooldown Sync |
| **Theme** | N/A | `theme.ts` | Future Table | Root CSS Variables | Future Theme API | Theme CMS | Custom Skin Presets |
| **Story** | `Event.story` | `EventProloguePage` | `events.story` | Client Memory | `/api/v1/event` | Cutscene Engine | Cinematic Narrative Packs |

---

## 5. Gameplay State Machines

### 5.1 Event State Machine
```mermaid
stateDiagram-v2
    [*] --> Draft: create_event(name)
    
    Draft --> Live: activate_event() [Verify 0 other live events]
    Live --> Ended: end_event() [Freeze scoring & submissions]
    Live --> Live: restart_event() [Atomic purge of user progress]
    
    Draft --> [*]: delete_event()
    Ended --> [*]: delete_event()
```

---

### 5.2 Participation State Machine
```mermaid
stateDiagram-v2
    [*] --> Enrolled: enter_event() [current_unlocked_tier = 1]
    
    state Enrolled {
        [*] --> InProgress
        InProgress --> InProgress: Solve tier < current_unlocked_tier (Score unaffected)
        InProgress --> InProgress: Solve tier == current_unlocked_tier [current_unlocked_tier += 1]
        InProgress --> Completed: current_unlocked_tier > Total Tiers
    }
    
    Enrolled --> [*]: event_restarted / event_deleted
```

---

### 5.3 Conversation & Chat Request State Machine
```mermaid
stateDiagram-v2
    [*] --> READY: Component Mount / Cooldown Expired
    
    READY --> CHECKING_RATE_LIMIT: User Submits Prompt
    
    CHECKING_RATE_LIMIT --> 429_TOO_MANY_REQUESTS: Sliding Window Exceeded
    429_TOO_MANY_REQUESTS --> READY: Wait Retry-After Duration
    
    CHECKING_RATE_LIMIT --> GENERATING: Rate Limit OK
    
    state GENERATING {
        [*] --> ContextAssembly
        ContextAssembly --> LLMInference: FallbackProvider Dispatch
        LLMInference --> PersistTurns: DB Commit (User + AI messages)
    }
    
    GENERATING --> COOLDOWN: Inference Success (200 OK)
    GENERATING --> READY: Inference Failure (502 / 503)
    
    COOLDOWN --> READY: 20s Timer Expires
```

---

### 5.4 Hint Reveal State Machine
```mermaid
stateDiagram-v2
    [*] --> Locked: Tier Initialized
    
    Locked --> Available: Hint Order == 1 OR Hint (Order-1) Revealed
    Available --> Revealed: POST /hints/{id}/reveal [Record HintReveal]
    Revealed --> Scored: Flag Validated [Penalty Applied to Completion]
```

---

### 5.5 Tier Completion State Machine
```mermaid
stateDiagram-v2
    [*] --> Unsolved: Tier Unlocked
    
    Unsolved --> EvaluatingFlag: POST /tiers/{order}/submit
    
    EvaluatingFlag --> Unsolved: String Mismatch (200 correct=false)
    EvaluatingFlag --> CalculatingScore: String Match (correct=true)
    
    state CalculatingScore {
        [*] --> QueryRevealedHints
        QueryRevealedHints --> ScoreCalculator: max(0, base - sum(penalties))
        ScoreCalculator --> CreateCompletionRecord: Frozen in DB
    }
    
    CalculatingScore --> Solved: Commit Transaction
    
    Solved --> Solved: Subsequent Submits (already_solved=true, 0 pts)
```

---

## 6. Future Foundation Compatibility

| Planned Feature | Reused Existing Objects | Evolving Existing Objects | New Objects Required | Schema Migration? | Risk Level |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **Persistent Conversations** | `Participation`, `Tier`, `Message` | `Conversation` (add `branch_id`, `status`) | `ConversationBranch`, `ChatCheckpoint` | Yes | **Medium** |
| **Attack Replay Engine** | `TierCompletion`, `Message`, `User` | `TierCompletion` (link `final_message_id`) | `ReplaySession`, `JailbreakClassification` | Yes | **Low** |
| **Theme Engine** | Client `theme.ts`, `Event` | `Event` (add `theme_id`, `theme_config` JSON) | `ThemePreset` | Yes | **Low** |
| **Challenge Event Packs** | `Event`, `Tier`, `Objective`, `Hint` | `Event` (add `pack_version`, `author_meta`) | `EventPackManifest`, `AssetAttachment` | Yes | **Medium** |
| **Adversarial Analytics** | `User`, `Tier`, `Participation` | `Message` (add token usage / latency metrics) | `TelemetryEvent`, `InjectionVectorMetric` | Yes | **Medium** |
| **Redis Runtime Engine** | `InMemoryUserRateLimiter`, `Leaderboard` | `LeaderboardRepository` (adapter switch) | `RedisRateLimiter`, `RedisLeaderboardCache` | No | **Low** |
| **Live Leaderboard (SSE/WS)**| `LeaderboardEntry`, `TierCompletion` | `LeaderboardRepository` | `LeaderboardBroadcaster`, `ScoreDeltaEvent` | No | **Medium** |
| **Story & Cutscene Engine** | `EventProloguePage`, `Event.story` | `Event` (evolve `story` to JSON schema) | `StoryAct`, `CutsceneSlide` | Yes | **Low** |
| **Dynamic Challenge Assets** | `Tier`, `Objective` | `Tier` (add `asset_manifest` JSON) | `ChallengeAsset`, `SignedAssetURL` | Yes | **Medium** |

---

## 7. Gameplay Engineering Invariants & Rules

Every future gameplay feature, endpoint, or domain service must adhere to the following non-negotiable architectural invariants:

### Rule 1: Never Bypass Participation
- All gameplay actions (`SendMessage`, `GetTierDetail`, `RevealHint`, `SubmitFlag`, `CompleteTier`) **must** resolve and validate the player's active [Participation](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/participation.py) for the live event.
- Access to tiers where `tier.order > participation.current_unlocked_tier` must be rejected with `HTTP 403 Forbidden` (`TierLockedError`) ([ADR-0008](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0008-competition-event-and-tier-model.md)).

### Rule 2: Never Mutate Frozen Scores
- Once written to `tier_completions`, the values of `base_points`, `penalty_points`, and `awarded_points` are immutable audit records ([ADR-0009](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0009-pure-scoring-system.md)).
- Future configuration edits to a tier or its hints must never retroactively recalculate or alter existing `tier_completions` records.

### Rule 3: Never Expose Confidential Tier Secrets
- Player-facing schemas ([ParticipantTierResponse](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/schemas/participation.py), [TierDetailResponse](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/schemas/participation.py)) must **never** include `system_prompt`, `guardrail_config`, `flag`, or internal LLM model connection parameters.

### Rule 4: Never Bypass Pure Domain Services
- Score calculation must execute strictly through the stateless domain service [ScoreCalculator](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/services/score_calculator.py).
- Scoring logic must not be embedded inside database triggers, SQL queries, or frontend clients.

### Rule 5: Never Couple Frontend Directly to Repositories
- `frontend-v2` communicates exclusively with the `/api/v1` REST gateway. Domain entities and database representations must never be assumed directly without passing through API response schemas.

### Rule 6: Exactly One Active Live Event
- The database must enforce that at most one event has `status = 'live'` at any given moment ([ADR-0008](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0008-competition-event-and-tier-model.md)).

### Rule 7: Deterministic Flag Validation
- Solves are governed strictly by deterministic string comparison against `tier.flag` ([ADR-0011](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0011-solve-strategy-pattern.md)). Non-deterministic automated LLM Judge evaluations are prohibited.

### Rule 8: Inward Dependency Rule
- Code in `domain/` must never import from `application/`, `infrastructure/`, or `api/`. Code in `application/` must never import from `infrastructure/` or `api/` ([ADR-0002](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0002-hexagonal-clean-architecture.md)).

---

## 8. Technical Debt Inventory

| ID | Description | Affected Objects | Risk | Recommended Milestone | Estimated Complexity |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **DEBT-01** | **Process-Local In-Memory Rate Limiting**: The current rate limiter ([InMemoryUserRateLimiter](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/security/rate_limiter.py)) stores request history in local process memory. In a multi-worker or multi-pod deployment, sliding windows are not shared across instances. | `InMemoryUserRateLimiter`, `check_chat_rate_limit` | **Medium** | Milestone 1.0 (Redis Integration) | Low (Implement Redis adapter for rate limiter port) |
| **DEBT-02** | **Client-Side Polling for Leaderboard**: Global standings rely on periodic client-side refetch queries, generating linear database load proportional to concurrent active players. | `LeaderboardRepository`, `LeaderboardPage` | **Medium** | Milestone 1.0 (Live Leaderboard) | Medium (Implement SSE or WebSocket broadcast channel) |
| **DEBT-03** | **Hardcoded Static Themes in Frontend**: Theme presets (`encore`, `jumanji`, `escape`) and CSS variables are statically compiled in `frontend-v2/src/lib/theme.ts` rather than being loaded dynamically from the live event configuration. | `theme.ts`, `Event`, `App.tsx` | **Low** | Milestone 1.1 (Theme CMS) | Low (Add theme JSON column to events table & API) |
| **DEBT-04** | **Single Linear Conversation Thread**: `Conversation` entities support only a single sequential thread per tier. Players cannot branch, checkpoint, or restart prompt experiments without losing prior context. | `Conversation`, `Message`, `TierPage` | **Low** | Milestone 1.2 (Chat Evolution) | Medium (Add conversation branching schema) |
| **DEBT-05** | **Monolithic Story Column**: The narrative storyline is stored as an unformatted string (`events.story`), while `frontend-v2` hardcodes a 4-slide prologue structure in `EventProloguePage.tsx`. | `Event.story`, `EventProloguePage` | **Low** | Milestone 1.1 (Story Engine) | Low (Adopt JSON schema for multi-slide event prologues) |
| **DEBT-06** | **Absence of Challenge Asset Pipeline**: Challenge media, downloadable artifacts, and evidence files are bundled into frontend static assets rather than served via an authenticated, tier-gated asset distribution pipeline. | `Tier`, `TierPage`, `assets/` | **Low** | Milestone 1.2 (Asset Distribution) | Medium (Implement tier-gated object storage URLs) |
