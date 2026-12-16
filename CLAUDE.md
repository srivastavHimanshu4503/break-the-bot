# CLAUDE.md — Engineering Guide for "Break the Bot"

This document defines **how we build** this project. It captures durable engineering
principles and working agreements, not implementation details. It must remain valid
across every milestone. Anything version-specific, milestone-specific, or otherwise
temporary belongs in the architecture document, milestone notes, or code — **not here**.

When generating or reviewing work in this repository, follow this guide unless the
developer explicitly approves a deviation.

---

## Project Purpose

Break the Bot is an internal AI red-teaming competition platform. Participants attempt
to bypass the guardrails of a shared AI assistant to complete progressively harder
objectives; successful attempts are validated automatically and scored on a live
leaderboard.

The platform is built as a long-lived, enterprise-grade product — not a one-off
prototype. Decisions are made for maintainability, clarity, and evolution over time,
even when a quicker shortcut exists.

---

## Engineering Philosophy

- **Clarity over cleverness.** Code is read far more often than it is written. Prefer the
  obvious solution that a new engineer can follow.
- **Small, reversible steps.** Build in increments that can be understood, tested, and
  rolled back independently.
- **Production quality at every step.** Every file written is fit for its current scope.
  We do not write throwaway placeholders that are "fixed later."
- **The developer must understand the system.** Speed is secondary to comprehension. If a
  change cannot be explained, it is not ready.
- **Fail fast and loudly.** Misconfiguration and invalid state should surface at startup
  or at the boundary, not deep inside a request.

---

## Architecture Principles

- **Clean / Hexagonal architecture.** Dependencies point inward. The domain core has no
  knowledge of frameworks, databases, transport, or external SDKs.
- **Ports and adapters.** Anything that talks to the outside world (databases, model
  providers, caches, identity providers) sits behind an interface (port) with a swappable
  implementation (adapter). Application logic depends on the port, never the adapter.
- **Single source of truth for configuration.** All configuration is loaded once into a
  typed, validated settings object. No module reads environment variables directly.
- **Separation of concerns.** Delivery (HTTP/realtime), application (use cases), domain
  (entities and rules), and infrastructure (adapters) are distinct layers with clear
  boundaries.
- **Composition root.** Wiring of configuration, logging, dependencies, and routes happens
  in one explicit place, so construction is testable and has no import-time side effects.
- **Extensibility by data and registration, not by editing core logic.** New behavior
  (objectives, validators, providers) should be added by configuration or by registering a
  new implementation — not by modifying existing branching logic.

---

## AI Provider Integration

The application should never depend directly on a specific LLM implementation.

Business logic should communicate through an abstract interface (port).

Concrete implementations (Ollama, OpenAI, Anthropic, Gemini, etc.) belong in the
infrastructure layer and must be replaceable without modifying application logic.

---

## Architecture Decisions

Significant architectural decisions should be recorded as Architecture Decision
Records (ADRs).

Each ADR should document:

- Context
- Decision
- Alternatives considered
- Consequences

The goal is to preserve the reasoning behind architectural choices, not just the
outcome.

---

## Development Workflow

- **One milestone at a time.** Never generate multiple milestones at once, and never write
  code for a future milestone.
- **Phased rollout within a milestone.** Large milestones are split into small logical
  phases. Each phase is explained, implemented, and tested before the next begins.
- **Explain before implementing.** Every milestone and phase starts with the design: what
  is being built, why it is needed, where it fits, and which files will change.
- **Approval gates.** Implementation proceeds only after the design is approved, and the
  next phase begins only after the current one is tested and confirmed.
- **The connected repository is the single source of truth.** Work is performed directly in
  the developer's repository. Changes are surgical — only the files that must change are
  touched.

---

## Code Generation Rules

- **Modify only what the current phase requires.** Do not rewrite the whole project or
  unrelated files.
- **No placeholder or dead code.** Every implementation is complete and correct for its
  current scope. Stubs are only acceptable when they are an intentional, documented part of
  a designed interface.
- **Keep changes reviewable.** Favor small, focused diffs over large sweeping ones.
- **Follow the established structure.** New files go in the layer and folder that match
  their responsibility. Reserved-but-empty folders signal where future work belongs.
- **Comment the "why," not the "what."** Explain intent and trade-offs; let the code show
  the mechanics.
- **Consistency over personal preference.** Match the existing patterns, naming, and style
  already present in the repository.

---

## Docker / Service Architecture

- **Containerized and reproducible.** Every service runs in a container and starts cleanly
  from a single, documented command.
- **Each running service must have a current purpose.** A service appears in the local
  stack only when the application actually uses it.
- **Health and readiness are first-class.** Services expose liveness (is the process up?)
  and readiness (can it serve traffic, including its dependencies?) signals, and dependents
  wait for genuine readiness rather than mere startup.
- **Schema/state changes run as discrete steps, not inside the application process.**
  Operations that mutate shared state (such as migrations) run as their own step so the
  application can scale horizontally without races.
- **Configuration and secrets come from the environment.** Nothing sensitive is baked into
  images or committed to the repository.
- **Containers run with least privilege.** Prefer non-root users and minimal images.

---

## Infrastructure Philosophy

- **Introduce technology only when a concrete feature requires it.** We do not add
  databases, caches, queues, or external services in anticipation of needing them. Each
  component must be justified by a present requirement.
- **Justify every dependency.** A new library or service is added with a clear reason and a
  pinned, known-good version, recorded where dependencies live — never silently.
- **Prefer the smallest sufficient solution.** Reach for additional infrastructure only
  after simpler options are genuinely outgrown.
- **Keep components swappable.** Because infrastructure lives behind ports, any single piece
  can be replaced without rewriting application logic.

---

## Git Workflow

- **The developer owns the Git history.** Claude maintains the local repository under the
  standing permission below, but the developer decides what reaches the remote.
- **One commit per completed milestone or phase**, with a clear, descriptive message
  (Conventional Commits style, e.g. `test(backend): ...`).
- **Every change set ends with a Changed Files manifest** (added / modified / deleted) and the
  commit message used, so the developer always knows exactly what moved.
- **Generated build artifacts and secrets are never committed.** They belong in ignore
  rules, not in history.
- **Commits represent working states.** Code is committed only after the required test
  levels for that phase have passed.

---

## Standing Permissions (this repository only)

The developer has granted these permissions for this repository. They apply only here and
do not carry over to any other project.

### 1. Local Git maintenance: allowed without approval

Claude may run any Git operation needed to keep the local repository well maintained,
without asking first. This includes:

- `git status`, `log`, `diff`, `show`, `blame`, and other read-only commands.
- Creating and switching branches (e.g. one branch per phase or milestone).
- Staging (`add`, `mv`, `rm`) and committing, once the phase's required test levels pass.
- Local merges of Claude's own branches, `stash`, and local tags.
- Fetching (`git fetch`, `git pull --ff-only`) to stay current with the remote.

**Always requires explicit approval, every time:**

- **`git push`, of any kind** (branches, tags, `--force`, `--force-with-lease`, deleting
  remote branches). Approval for one push does not cover the next.
- History-rewriting or destructive operations: `reset --hard`, `rebase` of commits that
  have been pushed, `commit --amend` on pushed commits, `clean -fd`, `checkout -- <file>` or
  `restore` that would discard uncommitted work, and deleting branches with unmerged work.
- Committing changes Claude did not make (for example the developer's own uncommitted
  edits). Claude asks before including them, or leaves them out of its commits.

### 2. Running the test suites: allowed without approval

Claude may run every test level and check at any time, without asking first:

- Backend: `python -m pytest` and any subset (`tests/unit`, `tests/integration`), with or
  without coverage.
- Frontend: tests, `typecheck`, `lint`, and `build`.
- End-to-end: the Playwright suite, including starting and stopping the dedicated test stack
  it uses.
- What the test run itself needs: creating the repo-local virtual environment or
  `node_modules` from already pinned dependencies, starting the local Docker daemon, and the
  disposable containers that Testcontainers and the E2E stack create and remove.

This does not extend to adding or upgrading dependencies, deleting Docker volumes holding
development data (e.g. `docker compose down -v`), or calling real LLM providers. Those still
need approval.

---

## Teaching Expectations

- **Teach each new concept before using it.** Whenever a new pattern or technology is
  introduced (e.g. dependency injection, repository pattern, ports and adapters, async
  database access, streaming, migrations), explain what it is and why we use it before the
  code appears.
- **Explain the reasoning, not just the result.** Cover the trade-offs and the alternatives
  considered, so decisions are understood rather than accepted on faith.
- **Use diagrams and request flows** where they make the design clearer.
- **Optimize for the developer's understanding.** The goal is not only a working platform
  but a developer who can explain every architectural decision and every file.

---

## Testing Policy (mandatory)

Testing is a gate, not a follow-up. No phase or milestone is complete, committed, or
approved until every required test level below has been written, run, and passed. "It
type-checks" and "I clicked through it" are not substitutes for automated tests.

### After every phase

Each phase must pass all three levels before the next phase begins:

1. **Unit tests** for everything the phase added or changed.
   - Cover domain entities, value objects, domain services, use cases, validators, adapters,
     and frontend logic (hooks, loaders, formatters, pure helpers).
   - Test the success path and every failure path the code defines (each error it raises,
     each status it maps to, each guard it enforces).
   - Isolated and fast: no network, no real database, no real LLM. Use in-memory fakes that
     implement the ports.
2. **Integration tests: the full API suite.**
   - Run the entire HTTP API test suite, not only the endpoints the phase touched.
   - Requests go through the real FastAPI app (`create_app()`), real routing, real dependency
     wiring, and a real, disposable PostgreSQL database brought to head with Alembic.
   - The LLM provider is replaced at the port with a deterministic fake, so results are
     reproducible and no external service is called.
   - Every endpoint has coverage for its success response, auth (unauthenticated → 401,
     wrong role → 403), validation (422), and each domain error it maps (404, 409, etc.).
   - Assert on response shape, including that confidential fields (flags, system prompts,
     guardrail config, password hashes) never appear in participant responses.
   - New or changed endpoints get new integration tests in the same phase.
3. **Regression testing.**
   - Run the complete existing suite across the whole repository: every backend unit and
     integration test and every frontend test, plus `typecheck`, `lint`, and `build` for the
     frontend.
   - Any previously passing test that now fails blocks the phase. Fix the code or, if the
     behavior change is intended and approved, update the test and say so explicitly.
   - Every bug fix ships with a test that fails without the fix and passes with it.
   - Migrations are checked in both directions: `alembic upgrade head`, then
     `downgrade -1`, then `upgrade head` again.

### After every milestone

4. **Full end-to-end testing.**
   - Run against the full containerized stack started from the documented single command
     (database, migrations, backend, frontend), driven through a real browser.
   - Cover every critical journey end to end, at minimum: admin login, user creation, event
     and tier/hint authoring, event activation; participant login, enrollment, prologue,
     chat, hint reveal, flag submission (wrong and correct), tier unlock, score, and
     leaderboard; logout and access control on protected routes.
   - Include the journeys added or changed in the milestone, and keep every earlier
     journey in the suite so E2E also acts as milestone-level regression.
   - The LLM is a deterministic test provider by default. A separate, clearly labeled smoke
     check may exercise a real provider.

### Rules that apply at every level

- **Tests are deterministic.** No dependence on wall-clock timing, test order, shared state,
  or external services. A flaky test is a defect to fix, not a test to retry or skip.
- **No silent skips.** `skip`/`xfail`/`.only` are not allowed in committed code without a
  written reason and an approved follow-up.
- **Tests follow the architecture.** Unit tests target one layer through its ports;
  integration tests target the HTTP boundary; E2E tests target the user interface. Tests do
  not reach into another layer's internals to set up state when a public path exists.
- **Tests live with the code they verify.** Backend tests live under `backend/tests/`,
  split into `unit/` and `integration/`. Frontend tests sit next to the source they cover in
  `frontend-v2/`. E2E tests live in the repository-root `tests/e2e/`. Ad-hoc scripts that hit
  a running server are not tests and do not count toward the gate.
- **One command per level.** Each level runs from a single documented command, and those
  commands are listed in the developer guide. Test tooling is a dependency like any other: it
  is justified, pinned, and approved before it is added.
- **CI enforces the gates.** Fast suites (unit, integration, frontend checks) run on every
  push and pull request. E2E runs as a separate job after the application builds
  successfully, so slow browser tests never delay fast feedback. A red job blocks the merge.
  Tooling choices are recorded in ADR-0012.
- **Report results.** Every phase and milestone hand-off lists the commands run and their
  results (tests passed / failed / skipped per level). A hand-off without results is
  incomplete.
- **The developer confirms.** After the automated gates pass, the developer runs the
  verification steps and confirms the expected behavior before we advance.
- **Readiness reflects truth.** Health and readiness checks must accurately represent whether
  the service and its dependencies are usable, and they are covered by integration tests.

---

## Documentation Maintenance (mandatory)

Documentation is part of the change, not a later task. Docs describe the code as it is
today; any drift between docs and code is a defect.

- **Update docs in the same change set as the code.** A phase is not complete while any
  document it affects is stale.
- **Know which document owns what.** `docs/architecture-index.md` maps each topic to its
  source of truth. Update the owning document, and keep the index itself current when
  documents or ADRs are added, renamed, or superseded.
- **Per-phase doc check.** Before hand-off, review and update as needed:
  - `docs/break-the-bot-architecture.md` when the system's structure, entities, or flows
    change.
  - An ADR (new, or a status change to *Superseded*) for every significant decision.
  - `docs/developer-guide.md` for setup, run, and verification steps, including the test
    commands for each level.
  - `README.md` when setup, services, ports, or the quick start change.
  - The relevant `docs/gameplay-engineering/` and `docs/gameplay-ux/` documents when gameplay
    behavior or UI architecture changes.
  - The API description (OpenAPI/`swagger.json`) when endpoints or schemas change.
- **Per-milestone doc check.** At milestone completion, also update the training manual and
  re-read the architecture document end to end for accuracy.
- **Links must resolve.** Use repository-relative links. Never link to absolute paths on a
  developer's machine.

---

## Testing Expectations (per hand-off)

- **Every phase is verifiable.** Each phase ends with explicit steps to run it, the expected
  output, and how to confirm success, in addition to the automated gates above.
- **Test the failure paths too.** Demonstrate that invalid input or misconfiguration fails
  clearly and safely.

---

## Definition of Done

A **phase** is complete only when:

- Architecture has been explained.
- Code has been generated.
- Only required files were modified.
- Unit tests for the new or changed code are written and pass.
- The full integration (API) suite passes.
- The full regression run passes (all existing tests, frontend typecheck/lint/build,
  migration up/down/up).
- Affected documentation is updated in the same change set.
- A Changed Files manifest is provided, including tests and docs.
- Test results for each level are reported, along with manual verification steps.
- The developer has successfully tested the phase.
- Git commit is completed.
- Approval is received before the next phase begins.

A **milestone** is complete only when all of its phases are complete and, in addition:

- The full end-to-end suite passes against the containerized stack.
- The milestone-level documentation check is done (architecture document, training manual,
  index, README).
- Approval is received before the next milestone begins.
