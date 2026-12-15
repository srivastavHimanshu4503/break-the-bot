# ADR-0012: Testing strategy, test tooling, and CI pipeline

- **Status:** Accepted
- **Relates to:** `CLAUDE.md` (Testing Policy), ADR-0006 (LLM provider abstraction),
  ADR-0010 (frontend architecture; `frontend-v2` is now the supported UI).

## Context

Until now the project had no enforced testing policy. Verification was mostly manual
(`curl` recipes in the developer guide, click-throughs, `tsc`). The automated tests that
existed were backend unit tests using in-memory fakes, one frontend `node:test` file, and
ad-hoc scripts in the root `tests/` folder that call a running server with hard-coded
credentials. There were no integration tests against a real database, no end-to-end tests,
and no CI.

`CLAUDE.md` now makes testing a gate: unit, integration (full API suite), and regression
tests after every phase, and full end-to-end tests after every milestone. That policy needs
concrete tools and a pipeline that runs them.

## Decision

| Area | Choice |
|------|--------|
| Backend unit tests | `pytest` + `pytest-asyncio` (already in use), in-memory fakes of the ports |
| Backend integration tests | `pytest` + **Testcontainers** starting a real **PostgreSQL 16** container, schema brought to head with Alembic, requests sent through `create_app()` with an httpx ASGI client, LLM replaced at the port with a deterministic fake |
| Frontend unit/component tests | **Vitest** + **Testing Library** (React, jest-dom, user-event) on jsdom |
| End-to-end tests | **Playwright**, driving a real browser against the full Docker Compose stack |
| CI | **GitHub Actions** |

### Pipeline shape

E2E tests are kept separate from the fast suites:

- **On every push and pull request:** backend unit tests, backend integration tests, and the
  frontend checks (Vitest, typecheck, lint, build) run as fast jobs.
- **Separate E2E job:** Playwright runs as its own job that depends on the application
  building successfully. It starts the stack, runs the browser suite, and uploads the report
  and traces as artifacts.
- A failing job in either group blocks the merge.

### Test locations

- `backend/tests/unit/` and `backend/tests/integration/`
- Frontend tests next to the source they cover in `frontend-v2/src/` (`*.test.ts(x)`)
- `tests/e2e/` at the repository root for Playwright

## Alternatives considered

- **Compose-managed test database instead of Testcontainers.** Simpler dependency list, but
  tests would rely on an externally started service and shared state between runs.
  Testcontainers gives each test session its own disposable database from inside the test
  process, which is the same on a laptop and in CI.
- **SQLite for integration tests.** Fast, but it does not behave like PostgreSQL (constraints,
  `NULLS LAST`, case-insensitive uniqueness, async driver). Integration tests must use the
  production database engine.
- **Keep `node:test` for the frontend.** No new dependency, but no JSX/DOM support and no
  integration with Vite's module resolution (`@/` aliases, JSON imports). Vitest reuses the
  Vite config.
- **Cypress instead of Playwright.** Comparable, but Playwright has first-class multi-browser
  support, built-in trace viewer, and parallelism without a paid service.
- **Running E2E in the same job as unit tests.** One job is simpler, but it makes every push
  slow and couples fast feedback to the slowest, most environment-sensitive suite.

## Consequences

- New pinned dev dependencies: `testcontainers`, `pytest-cov` (backend); `vitest`,
  `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`,
  `jsdom`, `@playwright/test` (frontend / E2E). None ship in runtime images.
- Integration tests and E2E require Docker on the machine that runs them (developer laptop
  and GitHub-hosted runners both qualify).
- E2E needs a deterministic LLM inside the running backend. That requires a test-only
  provider adapter selected by configuration, which must refuse to start when
  `ENVIRONMENT=production`. It is added as a normal adapter behind the existing port
  (ADR-0006), with no change to application logic.
- The root `tests/` scripts and `backend/tests/ollamaRunningTest.py` are not part of the gate.
  They are migrated into proper tests or removed.
- CI becomes the enforcement point for the regression rule in `CLAUDE.md`.
