# Break the Bot

AI Red-Teaming CTF platform. See `docs/break-the-bot-architecture.md` for the full architecture.

> **Milestone 0.1 — Project Foundation.** Only the backend (FastAPI) and frontend
> (Next.js) skeletons with health checks exist today. Database, Redis, Ollama,
> auth, and business logic arrive in later milestones.

## Prerequisites
- Docker + Docker Compose, **or** Python 3.12 and Node 20 for running locally.

## Quick start (Docker Compose)

```bash
cp backend/.env.example backend/.env
docker compose up --build
```

- Backend:  http://localhost:8000/healthz  and  http://localhost:8000/docs
- Frontend: http://localhost:3000  (shows live backend health)

## Run locally (without Docker)

```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload

# Frontend (separate terminal)
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

## Health endpoints
- `GET /healthz` — liveness (process is up).
- `GET /readyz` — readiness (ready to serve; dependency checks added later).

## Testing

Testing is mandatory after every phase and milestone (see the Testing Policy in `CLAUDE.md`
and ADR-0012). Full instructions: `docs/developer-guide.md` §12.

| Level | Where | Command |
|-------|-------|---------|
| Backend unit | `backend/` | `python -m pytest tests/unit` |
| Backend integration (full API suite, needs Docker) | `backend/` | `python -m pytest tests/integration` |
| Frontend unit/component + checks | `frontend-v2/` | `npm test && npm run typecheck && npm run lint && npm run build` |
| End-to-end (Playwright, needs Docker) | `tests/e2e/` | `npm test` |

CI (`.github/workflows/ci.yml`) runs the first three on every push and pull request, then
the E2E suite once they pass.

## Repository layout
See `docs/break-the-bot-architecture.md` §15. Folders marked with `.gitkeep` are
reserved for future milestones and intentionally contain no code yet.

## DeepInfra Prompt Caching Status

The provider and benchmark fully support DeepInfra prompt cache metadata.

As of testing on 2026-08-03:

- Prompt cache metadata (`usage.prompt_tokens_details`) is returned as `null` by the tested DeepInfra models.
- No client-side changes are required.
- When DeepInfra begins returning cache statistics, the provider and benchmark will consume them automatically.

