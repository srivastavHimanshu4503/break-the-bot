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

- **The developer owns the Git history.** Claude does not run Git commands or create commits
  unless explicitly asked.
- **One commit per completed milestone or phase**, with a clear, descriptive message.
- **Every change set ends with a Changed Files manifest** (added / modified / deleted) and a
  suggested commit message, so the developer always knows exactly what moved.
- **Generated build artifacts and secrets are never committed.** They belong in ignore
  rules, not in history.
- **Commits represent working states.** Code is committed only after it has been tested and
  confirmed.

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

## Testing Expectations

- **Every phase is verifiable.** Each phase ends with explicit steps to run it, the expected
  output, and how to confirm success.
- **The developer tests before we advance.** A phase is not finished until the developer has
  run it and confirmed the expected behavior.
- **Test the failure paths too.** Where it matters, demonstrate that invalid input or
  misconfiguration fails clearly and safely.
- **Verification grows with the system.** As the codebase matures, prefer automated checks
  (unit, integration, contract) over manual steps, and include a verification step in every
  non-trivial change.
- **Readiness reflects truth.** Health and readiness checks must accurately represent whether
  the service and its dependencies are actually usable.

---

## Definition of Done

A milestone (or phase) is complete only when:

- Architecture has been explained.
- Code has been generated.
- Only required files were modified.
- A Changed Files manifest is provided.
- Testing steps are provided.
- The developer has successfully tested the milestone.
- Git commit is completed.
- Approval is received before the next milestone begins.
