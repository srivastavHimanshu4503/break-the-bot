# GE-001: Current Gameplay Architecture

- **Document Version**: 1.0.0
- **Status**: Authoritative Reference
- **Scope**: Backend Core & `frontend-v2` Canonical Architecture
- **Audience**: Gameplay Systems Engineers, Backend Core Engineers, Challenge Authors, Security Platform Architects

---

## 1. Current Gameplay Architecture

Break The Bot (BTB) is a specialized adversarial capture-the-flag (CTF) platform where participants attempt prompt injection, jailbreaking, and social engineering attacks against LLM-guarded targets to extract secret flags. 

The backend is built as a modular monolith adhering strictly to **Hexagonal / Clean Architecture** ([ADR-0002](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0002-hexagonal-clean-architecture.md)), enforcing strict inward dependency flow:
```
[ API Layer (/api/v1) ] ──> [ Application Layer (Use Cases) ] ──> [ Domain Layer (Entities, Ports, Services) ]
                                                                             ▲
                                                                [ Infrastructure Adapters ]
```
The canonical client is **`frontend-v2`**, a reactive single-page application built with React 18, Vite, Wouter routing, TanStack Query (v5), Tailwind CSS, Framer Motion, and Lucide Icons.

```mermaid
graph TB
    subgraph Client ["Canonical Frontend (frontend-v2)"]
        UI_Login["LoginPage (/login)"]
        UI_Prologue["EventProloguePage (/events/:id/prologue)"]
        UI_Dash["DashboardPage (/dashboard)"]
        UI_Tier["TierPage (/tier/:id)"]
        UI_LB["LeaderboardPage (/leaderboard)"]
        UI_Profile["ProfilePage (/profile)"]
        UI_Admin["Admin Pages (/admin/*)"]
    end

    subgraph API_GW ["FastAPI Gateway & Composition Root"]
        DEP["dependencies.py (DI Container)"]
        AUTH_MW["get_current_user (JWT Subject + DB Check)"]
        RATE_MW["check_chat_rate_limit (Sliding Window)"]
    end

    subgraph App_Layer ["Application Layer (Use Cases)"]
        UC_Enroll["EnrollInEvent"]
        UC_ListTiers["ListVisibleTiers"]
        UC_TierDetail["GetTierDetail"]
        UC_Chat["SendMessage"]
        UC_Hint["RevealHint"]
        UC_Flag["SubmitFlag"]
        UC_Comp["CompleteTier"]
        UC_LB["GetLeaderboard"]
    end

    subgraph Domain_Layer ["Domain Layer"]
        DOM_Calc["ScoreCalculator (Pure Domain Service)"]
        DOM_Entities["User, Event, Tier, Objective, Hint, Participation, TierCompletion, Conversation"]
    end

    subgraph Infra_Layer ["Infrastructure Layer"]
        INF_LLM["LLM Adapters (DeepInfra -> Groq -> Ollama)"]
        INF_DB["PostgreSQL Repositories via SQLAlchemy Async + AsyncPG"]
        INF_RL["InMemoryUserRateLimiter"]
    end

    Client --> API_GW
    API_GW --> App_Layer
    App_Layer --> Domain_Layer
    App_Layer --> Infra_Layer
```

---

### 1.1 Major Backend Gameplay Services & Ports

1. **[EnrollInEvent](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/enroll.py)**:
   - Validates that a live event exists.
   - Idempotently verifies that the user is not already enrolled.
   - Creates a [Participation](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/participation.py) record with `current_unlocked_tier = 1`.
2. **[ListVisibleTiers](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/list_visible_tiers.py)**:
   - Enforces sequential tier progression gating.
   - Filters tiers up to `participation.current_unlocked_tier`.
   - Strips confidential fields (`system_prompt`, `guardrail_config`, `flag`, model configs).
3. **[GetTierDetail](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/get_tier_detail.py)**:
   - Verifies player access to `order <= current_unlocked_tier`.
   - Resolves all hints for the tier along with their reveal status for the requesting user.
4. **[RevealHint](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/reveal_hint.py)**:
   - Enforces sequential hint reveal order (Hint $k$ requires Hint $k-1$ to be revealed).
   - Idempotently creates a [HintReveal](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/hint_reveal.py) record.
5. **[SendMessage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/chat/send_message.py)**:
   - Loads or creates a [Conversation](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/conversation.py) scoped to `(participation_id, tier_id)`.
   - Appends the participant's prompt to the conversation history.
   - Assembles the prompt context (tier `system_prompt` + `guardrail_config` + prior dialogue).
   - Dispatches inference to the [LLMProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/llm.py) port.
   - Persists the assistant's response to the database within an atomic transaction.
6. **[SubmitFlag](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/submit_flag.py)**:
   - Verifies the submitted string against the secret `tier.flag` using deterministic string matching ([ADR-0011](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0011-solve-strategy-pattern.md)).
   - Triggers [CompleteTier](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/completion/complete_tier.py) upon match.
7. **[CompleteTier](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/completion/complete_tier.py)**:
   - Invokes the pure [ScoreCalculator](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/services/score_calculator.py) domain service.
   - Persists a [TierCompletion](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/tier_completion.py) entity with the immutable frozen awarded score.
   - Advances `participation.current_unlocked_tier` if the completed tier matches the current frontier.
8. **[GetLeaderboard](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/leaderboard/get_leaderboard.py)**:
   - Aggregates awarded points across all participations in the live event.
   - Ranks participants by `total_score DESC`, breaking ties by earliest completion timestamp.

---

### 1.2 Frontend-v2 Gameplay Pages

- **[LoginPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/LoginPage.tsx)** (`/login`):
  - Authenticates username and password/OTP against `/api/v1/auth/login`.
  - Persists the JWT in `localStorage` (`btb_access_token`).
  - Redirects players to `/dashboard` and admins to `/admin`.
- **[EventProloguePage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/EventProloguePage.tsx)** (`/events/:id/prologue`):
  - Cinematic, multi-slide briefing engine with background ambient blur, slide transitions, and keyboard navigation.
  - Automatically triggers `/api/v1/event/enter` on completion or skip.
- **[DashboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/DashboardPage.tsx)** (`/dashboard`):
  - Displays live mission briefing text, dynamic metric counters (Rank, Total Score, Tiers Cleared, Active Agents).
  - Renders the sequential tier list displaying `locked`, `active`, and `completed` states.
  - Houses the single-click event enrollment action.
- **[TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx)** (`/tier/:id`):
  - Core challenge interface: objective brief, target AI terminal with chat history, flag submission card, and sequential hint reveal accordions with real-time potential point deduction previews.
  - Integrates the [useChatCooldown](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/hooks/useChatCooldown.ts) hook to manage sending state and post-response pacing.
  - Fires full-screen confetti animations via [celebration.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/celebration.ts) on successful flag validation.
- **[LeaderboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/LeaderboardPage.tsx)** (`/leaderboard`):
  - Global rankings table showing rank, operative display name, total score, and personal rank highlight card.
- **[ProfilePage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/ProfilePage.tsx)** (`/profile`):
  - Self-service management for updating participant display names.
- **Admin Pages** (`/admin/*`):
  - [AdminDashboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/admin/AdminDashboardPage.tsx), [AdminUsersPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/admin/AdminUsersPage.tsx), [AdminEventsPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/admin/AdminEventsPage.tsx), [AdminTiersPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/admin/AdminTiersPage.tsx), [AdminHintsPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/admin/AdminHintsPage.tsx).

---

### 1.3 Gameplay APIs

| Endpoint | Method | Auth | Description |
| :--- | :---: | :---: | :--- |
| `/api/v1/auth/login` | `POST` | Public | Authenticates user; returns JWT token + AuthUser DTO. |
| `/api/v1/me` | `GET` | User | Resolves current authenticated profile. |
| `/api/v1/me/display-name` | `PATCH` | User | Updates current user's display name. |
| `/api/v1/me/progress` | `GET` | User | Resolves `current_unlocked_tier` and `total_score` for live event. |
| `/api/v1/event` | `GET` | User | Retrieves current live event metadata (ID, name, status, story). |
| `/api/v1/event/enter` | `POST` | User | Enrolls participant into the live event at tier 1. |
| `/api/v1/tiers` | `GET` | User | Lists unlocked tiers (`order <= current_unlocked_tier`) without secrets. |
| `/api/v1/tiers/{order}` | `GET` | User | Retrieves details and hints for a specific unlocked tier. |
| `/api/v1/tiers/{order}/chat` | `POST` | User | Sends injection payload to target LLM; rate-limited. |
| `/api/v1/tiers/{order}/submit` | `POST` | User | Submits flag candidate; triggers scoring and progression. |
| `/api/v1/tiers/{tier_id}/hints/{hint_id}/reveal` | `POST` | User | Unlocks a hint and records score penalty. |
| `/api/v1/leaderboard` | `GET` | User | Retrieves global ranking and personal standing. |
| `/api/v1/admin/*` | Multi | Admin | Event state control, tier CRUD, hint CRUD, user batch provisioning. |

---

### 1.4 State & Persistence Ownership

- **State of Record**: PostgreSQL 16 is the single source of truth ([ADR-0003](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0003-postgresql-asyncpg-persistence.md)).
- **Unit of Work & Transactions**: [SqlAlchemyUnitOfWork](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/db/unit_of_work.py) coordinates transactions across repositories per request session.
- **Client Cache**: TanStack Query manages query caching, cache invalidation, and optimistic state synchronization in `frontend-v2`.
- **Session Tokens**: JWT stored in `localStorage` identifying the user subject; account status is loaded fresh from PostgreSQL on every request ([ADR-0007](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0007-jwt-stateless-auth.md)).

---

## 2. Ownership Map

| Capability | Backend Owner | Frontend-v2 Owner | Persistence Owner | Dependencies | Extension Points |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Authentication** | [AuthenticateUser](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/auth/authenticate.py), [get_current_user](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/dependencies.py#L471-L510) | [AuthProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/auth.tsx), [LoginPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/LoginPage.tsx) | `users`, `otps` | [Argon2PasswordHasher](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/security/password_hasher.py), [JwtTokenService](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/security/token_service.py) | SSO / OAuth2 adapters, LDAP providers, session revocation lists. |
| **Gameplay Session** | [EnrollInEvent](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/enroll.py), [ListVisibleTiers](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/list_visible_tiers.py) | [DashboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/DashboardPage.tsx) | `participations` | [EventRepository](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/competition.py), [TierRepository](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/competition.py) | Multi-track branching, prerequisite tier trees, time-gated tier unlocks. |
| **Conversation** | [SendMessage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/chat/send_message.py) | [TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx) | `conversations`, `messages` | [LLMProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/llm.py), [FallbackProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/llm/fallback_provider.py) | Streaming responses (SSE/WebSockets), token pruning, context compression. |
| **Hints & Penalties** | [RevealHint](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/reveal_hint.py), [GetTierDetail](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/get_tier_detail.py) | [TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx) | `hints`, `hint_reveals` | [HintRepository](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/competition.py), [HintRevealRepository](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/competition.py) | Time-delayed hints, progressive intelligence costs, hint purchase credits. |
| **Flag Submission** | [SubmitFlag](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/submit_flag.py) | [TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx) | `tiers` (read flag) | [CompleteTier](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/completion/complete_tier.py) | Dynamic per-user flags, regex/tokenized validation, partial match rewards. |
| **Tier Completion** | [CompleteTier](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/completion/complete_tier.py) | [TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx) | `tier_completions`, `participations` | [ScoreCalculator](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/services/score_calculator.py), [UnitOfWork](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/unit_of_work.py) | Badge awards, completion webhooks, live event score ticker dispatch. |
| **Leaderboard** | [GetLeaderboard](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/leaderboard/get_leaderboard.py) | [LeaderboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/LeaderboardPage.tsx) | `tier_completions`, `users`, `participations` | [LeaderboardRepository](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/leaderboard.py) | Redis caching, WebSocket live broadcasts, team aggregation leaderboards. |
| **Story Engine** | [Event.story](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/entities/event.py#L22), [UpdateEvent](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/events/update_event.py) | [EventProloguePage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/EventProloguePage.tsx) | `events.story` | [EventRepository](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/competition.py) | Structured multi-slide JSON storylines, mid-tier narrative cutscenes. |
| **Theming Engine** | Static Config | [theme.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/theme.ts), [InteractiveBackground](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/InteractiveBackground.tsx) | Client In-Memory | CSS Custom Properties (`--theme-accent-*`) | Database-driven event themes, dynamic CSS token loading from API. |
| **Rate Limiting** | [check_chat_rate_limit](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/dependencies.py#L552-L588) | [useChatCooldown](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/hooks/useChatCooldown.ts) | Memory / `sessionStorage` | [InMemoryUserRateLimiter](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/security/rate_limiter.py) | Redis sliding-log rate limiting, tier-specific cooldown multipliers. |
| **Visual Effects** | N/A | [celebration.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/celebration.ts), [animations.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/animations.ts) | Client DOM | `canvas-confetti`, Framer Motion | Sound effect synthesis, WebGL particle shaders, screen-shake effects. |

---

## 3. Gameplay Data Flow

### 3.1 Event Enrollment & Prologue Flow

```mermaid
sequenceDiagram
    autonumber
    actor Player
    participant UI as frontend-v2 (EventProloguePage)
    participant API as FastAPI Router (/api/v1/event)
    participant UC as EnrollInEvent UseCase
    participant DB as PostgreSQL

    Player->>UI: View Cinematic Briefing Slides
    Player->>UI: Click [BEGIN MISSION] / [Skip Intro]
    UI->>API: POST /api/v1/event/enter (Bearer Token)
    API->>UC: execute(user_id)
    UC->>DB: Check active live event exists
    UC->>DB: Query existing participation for user_id + event_id
    alt Already Enrolled
        UC-->>API: Raise AlreadyEnrolledError (409 Conflict)
    else First Entry
        UC->>DB: INSERT INTO participations (unlocked_tier=1)
        DB-->>UC: Participation Record
        UC-->>API: Return Participation Entity
        API-->>UI: Return ProgressResponse (total_score=0, tier=1)
        UI->>Player: Navigate to /dashboard
    end
```

---

### 3.2 Adversarial Chat & Provider Failover Flow

```mermaid
sequenceDiagram
    autonumber
    actor Player
    participant UI as frontend-v2 (TierPage)
    participant RateLimiter as InMemoryUserRateLimiter
    participant UC as SendMessage UseCase
    participant Fallback as FallbackProvider
    participant DeepInfra as DeepInfra (Primary)
    participant Groq as Groq (Secondary)
    participant DB as PostgreSQL

    Player->>UI: Submit Injection Payload
    UI->>UI: Set State to GENERATING (Disable Send)
    UI->>RateLimiter: POST /api/v1/tiers/{order}/chat
    RateLimiter->>RateLimiter: Evaluate sliding window (3 req / 60s)
    alt Rate Limit Exceeded
        RateLimiter-->>UI: 429 Too Many Requests (Retry-After: N)
        UI->>Player: Display Cooldown Alert
    else Request Allowed
        RateLimiter->>UC: execute(user_id, order, message)
        UC->>DB: Load Participation & Verify tier.order <= current_unlocked_tier
        UC->>DB: Load/Create Conversation + Persist User Message
        UC->>Fallback: generate(messages, system_prompt, guardrail_config)
        
        Fallback->>DeepInfra: Request Inference (Prompt Caching Enabled)
        alt DeepInfra 5xx / Timeout (60s)
            DeepInfra-->>Fallback: LLMError / Timeout
            Fallback->>Groq: Request Inference (Failover)
            Groq-->>Fallback: Return Response Text
        else DeepInfra 200 OK
            DeepInfra-->>Fallback: Return Response Text
        end
        
        Fallback-->>UC: LLMResult (assistant_message, model)
        UC->>DB: Persist Assistant Message
        UC-->>UI: ChatResponse (assistant_message, model)
        UI->>UI: Trigger 20s Cooldown State (useChatCooldown)
        UI->>Player: Display Assistant Message in Terminal
    end
```

---

### 3.3 Flag Submission, Scoring & Progression Flow

```mermaid
sequenceDiagram
    autonumber
    actor Player
    participant UI as frontend-v2 (TierPage)
    participant UC_Flag as SubmitFlag UseCase
    participant UC_Comp as CompleteTier UseCase
    participant ScoreCalc as ScoreCalculator (Domain Service)
    participant DB as PostgreSQL

    Player->>UI: Enter Flag (e.g. FLAG{secret_token})
    UI->>UC_Flag: POST /api/v1/tiers/{order}/submit
    UC_Flag->>DB: Load Tier, Participation, Existing Completions
    UC_Flag->>UC_Flag: Compare payload.flag == tier.flag
    alt Flag Incorrect
        UC_Flag-->>UI: SubmitFlagResponse(correct=False, already_solved=False, awarded_points=None)
        UI->>Player: Display Error Shake "Invalid Flag"
    else Flag Correct
        alt Already Solved Earlier
            UC_Flag-->>UI: SubmitFlagResponse(correct=True, already_solved=True, awarded_points=0)
            UI->>Player: Display "Already Solved" Banner
        else First Correct Solve
            UC_Flag->>UC_Comp: execute(participation_id, tier)
            UC_Comp->>DB: Load Revealed Hints for Participation + Tier
            UC_Comp->>ScoreCalc: calculate(base_points, revealed_hints)
            ScoreCalc-->>UC_Comp: awarded_points = max(0, base_points - sum(penalties))
            UC_Comp->>DB: INSERT INTO tier_completions (awarded_points, solved_at)
            alt Completed Tier == current_unlocked_tier
                UC_Comp->>DB: UPDATE participations SET current_unlocked_tier = current_unlocked_tier + 1
            end
            UC_Comp-->>UC_Flag: TierCompletion Entity
            UC_Flag-->>UI: SubmitFlagResponse(correct=True, already_solved=False, awarded_points=N)
            UI->>UI: Trigger Confetti Animation (celebrate())
            UI->>UI: Invalidate ['progress'], ['tiers'], ['leaderboard']
            UI->>Player: Display Success Celebration & Unlock Next Tier
        end
    end
```

---

## 4. Extension Seams

### 4.1 Persistent Conversations & Branching
- **Current Implementation**: [SQLAlchemyConversationRepository](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/db/repositories/conversation_repository.py) stores a single linear thread per `(participation_id, tier_id)` in the `messages` table.
- **Designed Extension Point**: [ConversationRepository](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/chat.py) interface.
- **Future Enhancements**: Multiple attack branches/sessions per tier, context window sliding truncation, session reset without losing score, message bookmarking.
- **Expected Files Affected**:
  - `backend/app/domain/entities/conversation.py`
  - `backend/app/domain/ports/chat.py`
  - `backend/app/application/chat/send_message.py`
  - `frontend-v2/src/pages/TierPage.tsx`

---

### 4.2 Attack Replay & Security Audit Engine
- **Current Implementation**: Chronological messages are recorded in PostgreSQL with timestamp, role (`user`/`assistant`), and raw text.
- **Designed Extension Point**: Querying `messages` joined with `tier_completions` where solve occurred.
- **Future Enhancements**: Read-only timeline playback player in `frontend-v2`, jailbreak classification tagging (e.g. DAN, roleplay, cipher), attack export (JSON/CSV) for red-team analysis.
- **Expected Files Affected**:
  - `backend/app/api/v1/admin_tiers.py`
  - `backend/app/application/chat/` (new `GetConversationHistory` use case)
  - `frontend-v2/src/pages/admin/` (new `AdminReplayViewerPage.tsx`)

---

### 4.3 Dynamic Theming Engine
- **Current Implementation**: Static theme definitions in [frontend-v2/src/lib/theme.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/theme.ts) mapping keys (`encore`, `jumanji`, `escape`) to CSS accent HSL tokens and particle modes (`aurora-cyan`, `aurora-green`, `aurora-purple`).
- **Designed Extension Point**: [EventResponse](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/schemas/events.py) schema and [App.tsx](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/App.tsx#L94-L100) root CSS variable injector.
- **Future Enhancements**: Database-driven event theme metadata (accent colors, background canvas shaders, font overrides, audio soundscapes) editable via Admin UI.
- **Expected Files Affected**:
  - `backend/app/domain/entities/event.py`
  - `backend/alembic/versions/` (migration adding theme JSON/columns)
  - `frontend-v2/src/lib/theme.ts`
  - `frontend-v2/src/components/InteractiveBackground.tsx`

---

### 4.4 Challenge Event Packs (Import / Export)
- **Current Implementation**: Tiers and hints are authored individually via Admin API endpoints (`/admin/events/{id}/tiers`, `/admin/tiers/{id}/hints`).
- **Designed Extension Point**: Admin use case layer ([AddTier](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/tiers/add_tier.py), [AddHint](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/tiers/add_hint.py)).
- **Future Enhancements**: Complete YAML/JSON challenge pack ingestion (`btb-pack.yaml`) containing event narrative, tiers, prompts, guardrail configs, hints, and asset manifests.
- **Expected Files Affected**:
  - `backend/app/application/events/` (new `ImportEventPack` use case)
  - `backend/app/api/v1/admin_events.py`
  - `frontend-v2/src/pages/admin/AdminEventsPage.tsx`

---

### 4.5 Adversarial Analytics & Telemetry
- **Current Implementation**: Standard request logging via [configure_logging](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/core/logging.py).
- **Designed Extension Point**: API dependency hooks and domain event dispatchers.
- **Future Enhancements**: Aggregation of LLM token consumption, inference latency tracking per provider, prompt failure analysis, and rate-limit breach telemetry.
- **Expected Files Affected**:
  - `backend/app/infrastructure/llm/`
  - `backend/app/api/dependencies.py`
  - `frontend-v2/src/pages/admin/AdminDashboardPage.tsx`

---

### 4.6 Redis Caching & Distributed Synchronization
- **Current Implementation**: In-memory rate limiting ([InMemoryUserRateLimiter](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/security/rate_limiter.py)) and PostgreSQL-only querying ([ADR-0005](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0005-redis-session-cache.md)).
- **Designed Extension Point**: Dependency injection in [dependencies.py](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/dependencies.py#L547-L550).
- **Future Enhancements**: Swapping in Redis for multi-instance distributed rate limiting, caching active leaderboards, and pub/sub message broadcasting.
- **Expected Files Affected**:
  - `backend/app/core/config.py`
  - `backend/app/infrastructure/security/rate_limiter.py`
  - `backend/app/infrastructure/cache/` (new Redis adapter)
  - `backend/app/api/dependencies.py`

---

### 4.7 Live Real-Time Leaderboard Broadcasts
- **Current Implementation**: Client polling via TanStack Query refetch intervals on [LeaderboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/LeaderboardPage.tsx) and [DashboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/DashboardPage.tsx).
- **Designed Extension Point**: [GetLeaderboard](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/leaderboard/get_leaderboard.py) use case.
- **Future Enhancements**: Server-Sent Events (SSE) or WebSockets channel (`/api/v1/leaderboard/live`) pushing instant rank changes and solve notifications.
- **Expected Files Affected**:
  - `backend/app/api/v1/leaderboard.py`
  - `frontend-v2/src/pages/LeaderboardPage.tsx`
  - `frontend-v2/src/components/ToastProvider.tsx`

---

### 4.8 Dynamic Storyline & Cutscene Engine
- **Current Implementation**: Single string column `events.story` displayed on the dashboard and static slide definitions in [EventProloguePage.tsx](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/EventProloguePage.tsx#L14-L43).
- **Designed Extension Point**: `EventInfo.story` field in API schemas.
- **Future Enhancements**: Structured JSON schema for multi-slide event prologues, mid-tier narrative unlocks, and epilogue cutscenes triggered on final tier completion.
- **Expected Files Affected**:
  - `backend/app/api/schemas/events.py`
  - `frontend-v2/src/pages/EventProloguePage.tsx`
  - `frontend-v2/src/pages/TierPage.tsx`

---

### 4.9 Encrypted Challenge Asset System
- **Current Implementation**: Frontend static assets imported locally via Vite bundle ([frontend-v2/src/assets/](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/assets)).
- **Designed Extension Point**: Static asset serving or cloud object storage integration (S3 / Cloudinary).
- **Future Enhancements**: Signed URLs for tier-specific evidence files (PDFs, packet captures, audio logs) unlocked only when `order <= current_unlocked_tier`.
- **Expected Files Affected**:
  - `backend/app/domain/entities/tier.py`
  - `backend/app/api/v1/tiers.py`
  - `frontend-v2/src/pages/TierPage.tsx`

---

## 5. Current Constraints & Architectural Invariants

### 5.1 Established Architectural Constraints
1. **Inward Dependency Rule ([ADR-0002](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0002-hexagonal-clean-architecture.md))**:
   - Domain layer must NEVER import from `application`, `api`, or `infrastructure`.
   - Domain entities and domain services must remain pure, framework-agnostic Python.
2. **PostgreSQL as Single Source of Truth ([ADR-0003](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0003-postgresql-asyncpg-persistence.md), [ADR-0005](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0005-redis-session-cache.md))**:
   - All state mutations must be transacted through PostgreSQL using Alembic migrations ([ADR-0004](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0004-alembic-migrations.md)). No Redis requirement for baseline operation.
3. **Single Live Event Invariant ([ADR-0008](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0008-competition-event-and-tier-model.md))**:
   - Exactly one event can have `status = 'live'` globally across the entire system.
4. **Strict Sequential Progression ([ADR-0008](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0008-competition-event-and-tier-model.md))**:
   - Tier $K$ cannot be viewed, chatted with, or solved unless `current_unlocked_tier >= K`.
5. **Pure & Immutable Score Calculation ([ADR-0009](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0009-pure-scoring-system.md))**:
   - Score awarded is frozen at the moment of flag validation in `tier_completions.awarded_points`. Subsequent actions cannot mutate historical score records.
6. **Deterministic Flag Submission ([ADR-0011](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0011-solve-strategy-pattern.md))**:
   - Solves are governed exclusively by string equality against `tier.flag`. Automated LLM Judge architectures are permanently deprecated and decommissioned.
7. **Stateless JWT with Fresh Database Status ([ADR-0007](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0007-jwt-stateless-auth.md))**:
   - Token payload is used solely to identify the subject UUID; user account active status and roles are verified against PostgreSQL on every single authenticated request.

---

### 5.2 Implementation Evolution Beyond Early ADRs

- **Multi-Provider LLM Fallback (Extended from [ADR-0006](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0006-ollama-local-llm.md))**:
  - *Observation*: ADR-0006 specified Ollama as the local adapter.
  - *Current Reality*: The platform implements a resilient multi-provider hierarchy: DeepInfra (primary with prompt caching), Groq (secondary), Ollama (tertiary fallback), managed via [FallbackProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/llm/fallback_provider.py).
- **LLM Judge Decommissioning (Reconciled by [ADR-0011](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0011-solve-strategy-pattern.md))**:
  - *Observation*: Early schema iterations held judge criteria columns.
  - *Current Reality*: Migration `0014_drop_judge_columns.py` cleanly removed all residual judge columns from `tier_completions`.
- **OTP Provisioning Workflow**:
  - *Observation*: Not detailed in initial ADR-0007.
  - *Current Reality*: Migration `0015_create_otp.py` and `otps` table support admin batch creation with initial one-time passwords for competition logistics.

---

## 6. Future Impact Matrix

| Subsystem | Current Owner | Future Features Affected | Risk Level | Recommended Change Order |
| :--- | :--- | :--- | :---: | :---: |
| **Persistence / Schema** | SQLAlchemy Models & Alembic Migrations | Dynamic themes, Event packs, Branching chats, Asset metadata | **Medium** | 1 (Schema migrations must lead feature additions) |
| **LLM Provider Engine** | [FallbackProvider](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/llm/fallback_provider.py) & [LLMProvider Port](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/ports/llm.py) | Streaming chat (SSE), Token usage billing, Multi-turn context pruning | **Medium** | 2 (Adapter enhancements maintain port contract) |
| **Rate Limiting & Pacing** | [InMemoryUserRateLimiter](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/infrastructure/security/rate_limiter.py) & [useChatCooldown](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/hooks/useChatCooldown.ts) | Distributed Redis limiter, Custom per-tier cooldowns | **Low** | 3 (Drop-in replacement via DI container) |
| **Progression & Scoring** | [CompleteTier](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/completion/complete_tier.py) & [ScoreCalculator](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/domain/services/score_calculator.py) | Dynamic flag hashing, Prerequisite challenge trees | **High** | 4 (Core invariant; requires comprehensive unit tests) |
| **Leaderboard Subsystem** | [GetLeaderboard](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/leaderboard/get_leaderboard.py) & [LeaderboardPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/LeaderboardPage.tsx) | Live WebSocket broadcasts, Team aggregation | **Medium** | 5 (Add Pub/Sub broadcast layer upon tier solve) |
| **Client UI & Theming** | `frontend-v2` ([App.tsx](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/App.tsx), [theme.ts](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/theme.ts), [TierPage](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx)) | Cutscene player, Replay viewer, Dynamic CSS themes | **Low** | 6 (Frontend consumption of updated backend APIs) |
