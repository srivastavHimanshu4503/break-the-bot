# ADR-0010: Frontend architecture (participant UI)

- **Status:** Superseded by [ADR-0013](0013-frontend-v2-vite-spa.md). Originally accepted 2026-07-05. It describes the Next.js `frontend/` (since deleted), not the supported `frontend-v2/`.
- **Relates to:** ADR-0007 (JWT access-token-only auth). This ADR covers the Milestone 0.8
  participant frontend that consumes the existing backend APIs.

## Context

Milestone 0.8 builds the first participant-facing UI. The backend is complete and owns all
business logic (auth, gating, chat, judge, scoring, leaderboard). The frontend must *consume*
those APIs without duplicating rules, match the backend's engineering quality (clean layering,
type safety, minimal state, YAGNI), and be a simple, secure Demo MVP. A Next.js 14 App Router +
TypeScript skeleton already exists, and Docker Compose already provides `BACKEND_INTERNAL_URL`
for server-side access to the backend.

## Decision

- **Framework:** Next.js 14 **App Router** + **TypeScript** (already in the repo).
- **Styling:** **Tailwind CSS**, dark mode via a class on `<html>`.
- **Component library:** **hand-built**, small and reusable (Button, Card, Badge, Dialog,
  Table, Spinner, Toast). No third-party UI kit (shadcn/ui deferred) — keeps dependencies and
  surface minimal for the MVP.
- **Server state:** **TanStack React Query** — the single source of server state (caching,
  loading/error, invalidation, polling). No Redux/Zustand.
- **Client state:** exactly **one React Context** (`AuthContext`, current user + auth status);
  everything else is component-local. No global store.
- **HTTP:** native **`fetch`** wrapped once in `apiFetch` (typed, error-normalizing). No Axios.
- **Authentication — BFF with httpOnly cookie:** the browser talks only to same-origin Next
  **route handlers** (`/app/api/backend/*`, plus `/api/login` and `/api/logout`). The BFF stores
  the JWT in an **httpOnly, Secure, SameSite=Lax cookie** and forwards it to the backend. The
  token is never exposed to JavaScript (mitigates XSS token theft), survives refresh, and there
  is no CORS to manage. (Added in the auth phase; ADR-0007's access-token-only model is
  unchanged — expiry means re-login.)
- **Layering (mirrors the backend):** `components` (presentational) ← `hooks` (React Query) ←
  `services` (typed API calls) ← `lib/apiFetch`. `types/` mirrors backend DTOs as the single
  source of truth. Pages/route handlers stay thin; **no business logic is re-implemented** — the
  frontend trusts the API for scoring, ranking, and gating.
- **Chat transcript is session-local** for the MVP (there is no conversation-history endpoint
  yet); a history endpoint is deferred to a later milestone.
- **No premature infrastructure:** no SSR data-fetching for authenticated pages (client
  components + React Query), no WebSockets, no client cache beyond React Query, no i18n/PWA. The
  leaderboard refreshes by **polling** (consistent with backend ADR-0009: no real-time infra).

## Alternatives Considered

- **In-memory JWT (no BFF)** — simpler, but the token is reachable by JS and lost on refresh;
  rejected in favor of the more secure httpOnly-cookie BFF.
- **localStorage token** — rejected: classic XSS exfiltration target.
- **Redux/Zustand global store** — rejected (YAGNI): React Query + one Context suffices.
- **shadcn/ui or another component kit** — deferred: a handful of small in-house components is
  enough and keeps the dependency surface minimal.
- **Axios** — rejected: native `fetch` wrapped once has no dependency cost.

## Consequences

- Secure by default (token never in JS), no CORS to maintain, and a clean, testable layering
  that isolates API access behind services/hooks.
- Swaps stay local: real-time leaderboard (replace polling in one hook), an admin portal (new
  route group reusing services), or multiple events (event selector) need no redesign.
- The MVP accepts a session-local chat transcript until a history endpoint is added.

## Component hierarchy

```mermaid
flowchart TD
    Root["RootLayout (Providers: React Query, AuthContext)"] --> Nav["Navbar (event, score badge, logout)"]
    Root --> Pages
    subgraph Pages
      Login["/login → LoginForm"]
      Dash["/dashboard → EventBanner + ProgressBar + TierList"]
      Tier["/tier/[order] → TierDetail + HintList + ChatWindow"]
      Board["/leaderboard → LeaderboardTable"]
      Profile["/profile → ProfileCard + DisplayNameForm"]
    end
    TierList --> TierCard
    HintList --> HintCard --> ConfirmDialog["ConfirmationDialog (reveal penalty)"]
    ChatWindow --> MessageBubble
    Board --> LeaderboardTable
    Dash --> ProgressBar

    subgraph UI["Reusable UI kit (src/components/ui)"]
      Button
      Card
      Badge
      Dialog
      Table
      Spinner
      Toast
    end
    TierCard -.uses.-> Card
    HintCard -.uses.-> Card
    ConfirmDialog -.uses.-> Dialog
    LeaderboardTable -.uses.-> Table
    Nav -.uses.-> Badge
```

Data flows one way: pages/features call **hooks**, hooks call **services**, services call
**`apiFetch`** (→ BFF → backend). Presentational components receive data via props and never
fetch.
