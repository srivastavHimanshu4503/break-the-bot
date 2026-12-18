# Break the Bot

An internal AI red-teaming competition run as a Capture the Flag. Each tier is an AI
assistant guarding a hidden flag (`BTB{...}`). Participants chat with it, extract the flag,
and submit it to unlock the next tier; hints cost points, and a live leaderboard ranks
everyone.

- **Architecture:** [`docs/break-the-bot-architecture.md`](docs/break-the-bot-architecture.md)
  (navigation map: [`docs/architecture-index.md`](docs/architecture-index.md))
- **Engineering rules, testing policy, workflow:** [`CLAUDE.md`](CLAUDE.md)
- **Step-by-step setup and verification:** [`docs/developer-guide.md`](docs/developer-guide.md)
- **Open decisions for the developer:** [`todo.md`](todo.md)

## Stack

| Part | Technology | Folder |
|------|------------|--------|
| Backend API | Python 3.12, FastAPI, SQLAlchemy 2 (async), Alembic, Clean/Hexagonal architecture | `backend/` |
| Database | PostgreSQL 16 | (compose service) |
| LLM | Provider port with Ollama, Groq, DeepInfra, a fallback chain, and a test-only scripted adapter | `backend/app/infrastructure/llm/` |
| Frontend | Vite, React 19, TypeScript, Tailwind v4, React Query ([ADR-0013](docs/adr/0013-frontend-v2-vite-spa.md)) | `frontend-v2/` |
| End-to-end tests | Playwright | `tests/e2e/` |

## Prerequisites

- Docker with Docker Compose.
- For running without Docker or running the tests: Python 3.12 and Node 24.

## Quick start (Docker Compose)

```bash
cp backend/.env.example backend/.env
docker compose up --build -d
docker compose run --rm backend python scripts/create_admin.py --username admin --password 'Admin123!'
docker compose exec ollama ollama pull llama3.2   # once; needed for chat with LLM_PROVIDER=ollama
```

| Service | URL |
|---------|-----|
| Frontend (`frontend-v2`) | http://localhost:3001 |
| Backend API docs | http://localhost:8000/docs |
| Liveness / readiness | http://localhost:8000/healthz, http://localhost:8000/readyz |

Sign in at http://localhost:3001 as `admin`, create participants (each gets a one-time
password), create an event, add tiers and hints, and activate it. Each event can have its own
experience pack (story, wording, prologue images, accent colour), set in the event form
([ADR-0014](docs/adr/0014-event-experience-packs.md)). The developer guide walks
through every step with the API.

To use a hosted model instead of Ollama, set `LLM_PROVIDER` (`groq`, `deepinfra`, or
`fallback`) and the matching API key in `backend/.env`.

## Run locally (without Docker)

```bash
# Database: any PostgreSQL 16; the default URL in backend/.env.example expects localhost:5432
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python scripts/create_admin.py --username admin --password 'Admin123!'
uvicorn app.main:app --reload                          # http://localhost:8000

# Frontend (separate terminal)
cd frontend-v2
npm install
cp .env.example .env                                   # VITE_API_BASE_URL=http://localhost:8000/api/v1
npm run dev                                            # http://localhost:3001
```

## Testing

Testing is mandatory after every phase and milestone (see the Testing Policy in `CLAUDE.md`
and [ADR-0012](docs/adr/0012-testing-strategy-and-ci.md)). Full instructions:
[developer guide §12](docs/developer-guide.md#12-automated-tests).

| Level | Where | Command |
|-------|-------|---------|
| Backend unit | `backend/` | `python -m pytest tests/unit` |
| Backend integration (full API suite, needs Docker) | `backend/` | `python -m pytest tests/integration` |
| Frontend unit/component + checks | `frontend-v2/` | `npm test && npm run typecheck && npm run lint && npm run build` |
| End-to-end (Playwright, needs Docker) | `tests/e2e/` | `npm test` |
| Docs links | repository root | `python scripts/check_doc_links.py` |

CI (`.github/workflows/ci.yml`) runs the backend, frontend, and docs checks on every push and
pull request, then the E2E suite once the code checks pass.

## Repository layout

| Path | Contents |
|------|----------|
| `backend/app/` | `domain/`, `application/`, `infrastructure/`, `api/` layers; `main.py` app factory |
| `backend/alembic/` | Database migrations (`0001`–`0020`) |
| `backend/scripts/` | `create_admin.py` (admin bootstrap) |
| `backend/tests/` | `unit/` and `integration/` suites |
| `frontend-v2/src/` | Pages, components, API client, experience packs (`experience/<pack>/`) |
| `tests/e2e/` | Playwright suite and its isolated compose stack |
| `docs/` | Architecture, ADRs, developer guide, training manual, gameplay engineering and UX docs |
| `scripts/` | Repository tooling (`check_doc_links.py`) |
| `database/`, `docker/`, `infrastructure/`, `shared/` | Reserved, empty (`.gitkeep`) |

## DeepInfra prompt caching status

The provider and benchmark (`backend/benchmark_prompt_cache.py`) support DeepInfra prompt
cache metadata. As of testing on 2026-08-03, the tested DeepInfra models return
`usage.prompt_tokens_details` as `null`. No client change is needed; when DeepInfra starts
returning cache statistics, the provider and benchmark will read them automatically.
