# Break the Bot — Release Checklist

Release-readiness reference for production demos and open-source publishing. This document
covers the **frontend**; it does not change any backend, API, or gameplay behavior.

---

## Environment variables

### Frontend (`frontend/.env.local`)

| Variable | Required | Purpose | Example |
| --- | --- | --- | --- |
| `BACKEND_INTERNAL_URL` | yes | Server-side URL the BFF uses to reach the backend | `http://backend:8000` (compose) / `http://localhost:8000` (local) |
| `NEXT_PUBLIC_SITE_URL` | recommended | Public base URL used for absolute Open Graph / canonical metadata | `https://breakthebot.internal` |

`NEXT_PUBLIC_SITE_URL` falls back to `http://localhost:3000` when unset, so builds succeed
without it — but set it in production so social/link previews resolve correctly.

Backend env (DATABASE_URL, JWT secret, admin bootstrap, model provider, etc.) is documented in
the repo README / backend `.env.example` and is unchanged by this PR.

---

## Build & deploy

- [ ] `cd frontend && npm ci`
- [ ] `npm run typecheck` — passes with no errors.
- [ ] `npm run lint` — no errors.
- [ ] `npm run build` — completes with no build errors and no blocking warnings.
- [ ] Confirm the `standalone` output is produced (used by the multi-stage Dockerfile).
- [ ] `npm run start` (or the Docker image) serves the production build.
- [ ] Backend reachable at `BACKEND_INTERNAL_URL`; `/api/health` returns OK.
- [ ] Admin user bootstrapped (see backend docs) before the demo.

### Production sanity (no console/hydration issues)

- [ ] No red console errors on any page during a full click-through.
- [ ] No React hydration warnings (dark theme + fonts are applied on the server via the root
      layout, so first paint matches the client).
- [ ] Favicon renders (`app/icon.svg`).
- [ ] `<title>` updates per page (e.g. "Dashboard · Break the Bot", "Tier 3 · Break the Bot").
- [ ] Link preview (Open Graph/Twitter) shows the title + description. Optional: add a
      `1200×630` `opengraph-image` for a richer card (see README assets below).

---

## Final manual QA checklist

### Authentication
- [ ] `/login` renders as a centered card; tab order Username → Password → Sign in.
- [ ] Invalid credentials show "Invalid username or password."; disabled/locked shows the 403 copy.
- [ ] Successful login routes by role (admin → `/admin`, participant → `/dashboard`).
- [ ] Visiting a protected route while logged out redirects to `/login?next=…` and returns after login.
- [ ] Log out clears the session and returns to `/login`.

### Admin flow
- [ ] Dashboard: StatGrid (Participants, Active event, Ranked players, Average score), leaderboard
      preview, Quick actions navigate correctly.
- [ ] Users: create participant → one-time-password dialog appears once; list refreshes; empty state
      shows with a create action.
- [ ] Events: create (panel toggles + collapses on success); filter slot renders (visual only);
      Activate / End / Restart / Edit all work; empty state with create action.
- [ ] Event detail: dominant title + status badge + dates; StatGrid (Tiers / Hints / Base points);
      add tier (toggles), add hint, edit tier; empty state when no tiers.

### Participant flow
- [ ] Not enrolled: EventCard → "Enter competition"; briefing shown when the event has a story,
      otherwise straight to the current tier.
- [ ] Mission briefing: readable story, metadata, "Begin mission" resumes at the current tier.
- [ ] Dashboard: StatGrid (Current tier, Points, Rank, Tiers unlocked), dominant Current Objective
      with "Continue mission", tier grid, leaderboard preview.
- [ ] Tier: order is Objective → Chat → Submit flag → Hints → Progress → Navigation.

### Chat
- [ ] Messages send/receive; auto-scroll to newest; thinking indicator shows while awaiting.
- [ ] Retry works on a 502/503; the composer disables while a request is in flight.

### Hints
- [ ] Hints show Locked / Available / Revealed via StatusBadge; sequential gating enforced.
- [ ] Reveal opens the confirmation dialog with the penalty; Escape/scrim/Cancel close it; error
      keeps it open.

### Leaderboard & scoring
- [ ] Standings poll (~15s) while the tab is active; your row is highlighted; "Your rank / points"
      StatCards show when ranked.
- [ ] Solving a tier updates score and unlocks the next tier (SolvedBanner + Progress).

### Empty / error / loading states
- [ ] Every list (users, events, tiers, leaderboard) has an EmptyState explaining what happened
      and what to do next — no blank screens.
- [ ] 404 (unknown route) shows the shared not-found page; a thrown error shows the error boundary
      with Retry; both offer a way home.
- [ ] Loading states use LoadingSkeleton / Spinner — no ad-hoc spinners.

### Responsive (desktop / large laptop / small laptop / tablet)
- [ ] StatGrids collapse 4 → 2 → 1; tables scroll horizontally instead of overflowing.
- [ ] Header, admin nav, and action bars wrap cleanly; dialogs stay centered and scroll internally.
- [ ] Chat window keeps its height; no clipped or overlapping content.

### Accessibility
- [ ] Exactly one `<main>` landmark per page.
- [ ] Keyboard-only pass through admin + participant flows; visible focus ring on every control.
- [ ] Escape closes all dialogs; focus moves into the dialog on open.
- [ ] Loading and errors are announced (`aria-busy` / `aria-live` / `role="status"` / `role="alert"`).
- [ ] Heading order is logical (h1 page title → h2 sections → h3 card titles).

---

## README asset suggestions

Recommended captures to embed in the repo README (place under `docs/assets/`):

**Screenshots (PNG, dark theme):**
- `admin-dashboard.png` — StatGrid + leaderboard preview.
- `admin-event-detail.png` — event header + tier authoring.
- `participant-dashboard.png` — Current Objective + StatGrid.
- `tier-chat.png` — the tier page mid-conversation with the bot.
- `leaderboard.png` — live standings with a highlighted row.
- `mission-briefing.png` — the briefing screen.

**GIFs (short, ≤10s, place under `docs/assets/`):**
- `solve-a-tier.gif` — chat → find flag → submit → SolvedBanner → next tier unlocks.
- `reveal-hint.gif` — hint states + the reveal confirmation dialog.
- `admin-create-event.gif` — create event → add tier → activate.

**Diagrams:**
- `architecture.svg` — Next.js (App Router) → BFF route handlers → FastAPI backend → Postgres,
  with the httpOnly-cookie auth boundary highlighted.
- `request-flow.svg` — a chat/solve request from browser → BFF → backend use case → DB.
- `design-system.svg` — token layer → primitives (Button/Card/Table/Dialog/…) → composed pages,
  showing how one `--radius`/color change propagates app-wide.

**Suggested `og-image` (optional, richer link previews):**
- A `1200×630` PNG with the product name, one-line tagline, and the neutral dark palette. Drop it
  in as `frontend/app/opengraph-image.png` (Next auto-wires the meta tags) or reference it from
  `openGraph.images` in `app/layout.tsx`.
