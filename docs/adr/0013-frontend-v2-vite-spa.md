# ADR-0013: `frontend-v2` (Vite + React SPA) is the supported frontend

- **Status:** Accepted. Records the frontend as built; supersedes ADR-0010.
- **Supersedes:** ADR-0010 (Next.js App Router frontend with a BFF and httpOnly-cookie auth).
- **Relates to:** ADR-0007 (JWT access token only), ADR-0009 (leaderboard computed on read, polled),
  ADR-0012 (testing strategy), GE-004 (experience packs), GE-005 (retiring `frontend/`).

## Context

ADR-0010 chose Next.js 14 with a backend-for-frontend (BFF): the browser called same-origin
Next route handlers, which kept the JWT in an httpOnly cookie and forwarded it to FastAPI.
That frontend lives in `frontend/`.

Development then moved to `frontend-v2/`, a separate Vite + React single-page app with a
heavier gameplay presentation (themed experience packs, cinematic prologue, a 3D lanyard,
animated transitions). All current gameplay and admin work happens there, CI tests it, and
the E2E suite drives it. `frontend/` was no longer developed and has since been deleted
(GE-005 Phase 5.0). ADR-0010 therefore no longer describes the system.

## Decision

`frontend-v2/` is the supported participant and admin UI.

| Concern | Choice |
|---------|--------|
| Build / runtime | Vite 7, React 19, TypeScript; built to static files and served by nginx (`frontend-v2/Dockerfile`) |
| Routing | `wouter` (`src/App.tsx`); `ProtectedRoute` is a UX guard only, the backend enforces every permission |
| Server state | TanStack React Query (`src/main.tsx`); queries refetch on page load and after the user's own mutations. Live views poll every 15 s (`LIVE_REFRESH_INTERVAL_MS`): the leaderboard page and the event briefing (ADR-0009) |
| Client state | One React context for auth (`src/lib/auth.tsx`); everything else is component-local |
| HTTP | Native `fetch` wrapped once in `src/lib/api.ts` (typed DTOs, `ApiError` normalization) |
| Backend access | Direct cross-origin calls to `VITE_API_BASE_URL` (baked in at build time); the backend allows the origin via `CORS_ORIGINS` |
| Auth token | JWT in `localStorage` under `btb_access_token`, sent as `Authorization: Bearer` (see Consequences) |
| Styling | Tailwind CSS v4 and a small set of in-house components (`src/components/`), framer-motion for transitions |
| Event identity | Experience packs (`src/experience/<pack>/`, GE-004): branding, story, terminology, and UI copy as validated JSON |
| Tests | Vitest + Testing Library; Playwright E2E (ADR-0012) |

## Alternatives considered

- **Keep developing `frontend/` (Next.js + BFF).** Stronger token handling and no CORS, but
  the gameplay presentation was built in `frontend-v2/`; porting it back would duplicate work
  with no product gain.
- **Add a BFF in front of `frontend-v2/`** (a small proxy that stores the JWT in an httpOnly
  cookie). The best fix for the token-storage risk below, but it adds a running service. It
  is the intended path if the threat model requires it (see Consequences).
- **In-memory token only.** Removes the persistent `localStorage` copy, but every page
  reload signs the user out, which is unacceptable during a timed event.

## Consequences

- **Token storage is weaker than ADR-0010.** Any script that runs on the page (an XSS bug or a
  compromised dependency) can read the token from `localStorage`. This is accepted for the
  internal, time-boxed event context, with these mitigations: tokens expire
  (`ACCESS_TOKEN_EXPIRE_MINUTES`), the backend re-checks the account on every request
  (ADR-0007), and React escapes rendered content by default. If the platform is exposed more
  widely, add the BFF/httpOnly-cookie pattern before then.
- **CORS must be maintained.** Every origin that serves the frontend must be listed in
  `CORS_ORIGINS`. There is no default origin regex (the dev-tunnel and Codespaces wildcards
  and the `api.ts` tunnel rewrite were removed); `CORS_ORIGIN_REGEX` can add one if needed.
- **The API URL is fixed at build time.** Each environment needs its own image build with
  the right `VITE_API_BASE_URL`.
- **No UI kit.** The 55 shadcn/ui files that once sat in `src/components/ui` were never used
  by the pages and were removed in the lint-debt phase, together with 44 dependencies they
  (or nothing) used. Add a primitive back only when a page needs it.
- **`frontend/` is deleted.** Its compose service, the `localhost:3000` CORS entry and its
  README entries were removed with it (GE-005 Phase 5.0). It can be recovered from Git
  history if ever needed.
