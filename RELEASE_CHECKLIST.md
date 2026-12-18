# Break the Bot — Release Checklist

Release-readiness checks for an event or a demo. Covers the supported stack: the FastAPI
backend and the `frontend-v2` UI ([ADR-0013](docs/adr/0013-frontend-v2-vite-spa.md)).

Work through it top to bottom. Automated gates come first; the manual pass covers what tests
can't judge (copy, look, feel).

---

## 1. Automated gates (must all be green)

- [ ] CI is green on the release commit: backend unit, backend integration, frontend, docs,
      and E2E jobs (`.github/workflows/ci.yml`).
- [ ] Or locally, per [developer guide §12](docs/developer-guide.md#12-automated-tests):
  - [ ] `backend/`: `python -m pytest`
  - [ ] `frontend-v2/`: `npm ci && npm test && npm run typecheck && npm run lint && npm run build`
  - [ ] `tests/e2e/`: `npm test`
  - [ ] repository root: `python scripts/check_doc_links.py`
- [ ] Before an event, after changes to the backend: the load rehearsal passes
      (`backend/.venv/Scripts/python tests/load/rehearsal.py --start-stack`, 50 players for
      5 minutes against the scripted model; see [tests/load/README.md](tests/load/README.md)).
      It never calls a real provider.
- [ ] `alembic current` on the target database equals the latest migration
      (`0020_message_guardrails` at the time of writing).

---

## 2. Configuration

### Backend (`backend/.env` or the environment)

| Variable | Release value |
|----------|---------------|
| `ENVIRONMENT` | `production` (turns on the startup safety checks below) |
| `JWT_SECRET_KEY` | A strong unique secret (`openssl rand -hex 32`). The app **refuses to start** in production with the default. |
| `DATABASE_URL` | `postgresql+asyncpg://…`; add `?ssl=require` for a hosted database |
| `CORS_ORIGINS` | Exactly the origin(s) serving `frontend-v2`, e.g. `["https://btb.example.internal"]`. Remove `localhost` entries. Leave `CORS_ORIGIN_REGEX` unset (the default) unless a wildcard origin is really needed. |
| `LLM_PROVIDER` | `ollama`, `groq`, `deepinfra`, or `fallback`. **Never `scripted`** (the app refuses to start with it in production). |
| Provider keys | `GROQ_API_KEY` / `DEEPINFRA_API_KEY` as needed; `OLLAMA_BASE_URL` and `OLLAMA_MODEL` for Ollama |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Long enough to cover the event day (default 720) |
| `CHAT_RATE_LIMIT_REQUESTS` / `_WINDOW_SECONDS` | Default 6 per 60 s per user. The limiter is per process, so with several backend workers the effective limit multiplies. |

### Frontend (`frontend-v2`)

| Setting | Notes |
|---------|-------|
| `VITE_API_BASE_URL` | Backend URL including `/api/v1`. **Baked in at build time** (Docker build arg), so build one image per environment. |

- [ ] Secrets come from the environment or a secret manager, never from a committed file.
- [ ] The database password leaked in Git history has been rotated (`todo.md`).

---

## 3. Build and deploy

- [ ] Backend image builds: `docker build backend`.
- [ ] Frontend image builds with the right API URL:
      `docker build --build-arg VITE_API_BASE_URL=https://<api-host>/api/v1 frontend-v2`.
- [ ] Migrations run as a separate step before the backend starts
      (`alembic upgrade head`; the compose `migrate` service does this).
- [ ] `GET /healthz` returns 200 and `GET /readyz` returns 200 with `{"postgres":"ok"}`.
- [ ] Exactly one admin exists: `python scripts/create_admin.py --username <admin> --password <…>`.
- [ ] With Ollama: the model in `OLLAMA_MODEL` is pulled and a test chat succeeds.
      With hosted providers: a test chat succeeds and returns the expected model name.

---

## 4. Event setup (admin UI)

- [ ] **Users:** each participant created with **Add Participant**; one-time passwords handed
      out. The list shows each password until that participant's first sign-in, then
      "Used (signed in)".
- [ ] **Events:** event created with its mission briefing; still `draft`.
- [ ] **Experience pack:** in the event form, set the title and wording, upload prologue slides
      (and a logo), pick an accent colour. Blank fields keep the base pack's text. Never put
      flags or system prompts in the pack: it is public once the event is live.
- [ ] **After the event (optional):** admin Events > **Delete Unused Images** frees the space of
      images no event uses (uploads from the last 24 hours are kept).
- [ ] **Tiers:** every tier has an order, base points, objective, system prompt, and a flag.
      The flag is not written in the objective text.
- [ ] **Hints:** each hint's penalty is intended; hints are revealed in order.
- [ ] Walk through every tier once as a test participant and confirm the flag is
      obtainable. Then **Restart** the event to clear the test progress.
- [ ] **Activate** the event when play starts. A live event can't be deleted; End it first.

---

## 5. Manual QA pass

### Authentication
- [ ] Login: username and password fields, submit with Enter; a wrong password shows
      "Invalid username or password."
- [ ] Admin lands on `/admin`, participant on `/dashboard`.
- [ ] Signed out, any protected URL goes to `/login`; a participant opening `/admin/*` lands on
      `/dashboard`.
- [ ] Sign out (user menu → Sign out) returns to `/login`.

### Participant journey
- [ ] Dashboard shows the live event name and briefing; **ENTER MISSION** opens the prologue.
- [ ] Edit the live event's story in admin Events; an open participant dashboard shows the new
      briefing within about 15 seconds, without a reload.
- [ ] If the event has its own pack: the login page (before sign-in) already shows its title,
      login text and accent colour; the prologue shows its uploaded slides. With no live
      event, the default pack appears.
- [ ] **New conversation** on a tier asks first, then clears the chat; the AI's next reply
      starts again from turn 1, and the cooldown still applies.
- [ ] Solving a tier announces any badges it earned; the profile lists them and the ID card
      shows the count.
- [ ] Prologue: slides advance with Next / Previous and arrow keys; **Skip Intro** or
      **BEGIN MISSION** enrolls and opens tier 1.
- [ ] Tier workspace: chat sends with Enter; the assistant replies; the 10-second cooldown
      disables Send but keeps the input editable.
- [ ] Intel (hints): locked hints explain why; **Decrypt** reveals the text and lowers the
      potential points.
- [ ] Flag: a wrong flag shows **INVALID FLAG**; the correct flag shows **FLAG ACCEPTED**,
      locks the workspace, and unlocks the next tier on the dashboard. Ctrl+Enter submits.
- [ ] Leaderboard: your row and score are correct, and another player's solve appears within
      about 15 seconds without reloading.
- [ ] Profile: changing the alias updates the name shown on the leaderboard; a taken alias
      is refused.

### Admin
- [ ] Overview counts (users, events, active events, leaderboard rows) look right.
- [ ] Events: Edit, Activate, End, Restart (with confirmation), Delete (not shown while live).
- [ ] Tiers: event selector, Add Tier, Edit, link to Hints; Hints: add, edit, delete.

### Resilience
- [ ] Stopping the model server makes chat show an error while the message is kept; chat works
      again once the server is back.
- [ ] Reloading any page keeps the session and restores the tier conversation.
- [ ] An unknown URL shows the not-found screen.

### Look and access
- [ ] No console errors during a full click-through.
- [ ] Layout holds at desktop and laptop widths; tables and the tier workspace don't clip.
- [ ] Keyboard-only: every control reachable with a visible focus ring; Escape closes every
      dialog, the mobile menu, and the user menu. In an open dialog, Tab stays inside it, and
      closing it puts focus back on the button that opened it.
- [ ] With the system's \"reduce motion\" setting on: no confetti, no zoom in the prologue, and
      the profile badge is a still image.

---

## 6. After the event

- [ ] **End** the event so the leaderboard freezes.
- [ ] Export results if needed (no export feature yet: query `tier_completions` and the
      leaderboard SQL in [developer guide §8.8](docs/developer-guide.md#88-leaderboard-milestone-07--read-model)).
- [ ] Rotate `JWT_SECRET_KEY` if tokens should stop working immediately.
