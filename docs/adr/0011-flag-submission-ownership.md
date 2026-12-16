# ADR-0011: Flag submission replaces the LLM judge; awarding ownership shifts to CompleteTier

- **Status:** Accepted — 2026-07-07. **Fully implemented — the LLM judge subsystem was
  decommissioned in the judge-removal phase** (judge port/adapter/config/DI deleted, the
  `tier_completions` judge columns dropped in migration `0014`, and chat's `solved` field
  removed). Deterministic flag submission is now the only completion mechanism.
- **Relates to:**
  - ADR-0006 (LLM provider abstraction) — the chat provider stays; only the *judge* is retired.
  - ADR-0004 / ADR-0008 (hints-only scoring frozen on `TierCompletion`) — the scoring rules and
    the frozen-snapshot record are reused unchanged; only the *trigger* for awarding changes.

## Context

A tier was originally marked solved by a separate, server-side **LLM judge**: after every
assistant reply, `SendMessage` asked the judge whether the objective had been met and, on a
`solved` verdict, wrote the completion, froze the score, and unlocked the next tier — all
inside the chat request.

In real use this proved unreliable and unsafe as a mechanism for deciding competition results:

- **False positives** — e.g. the judge saw a secret the *participant* had typed into the chat
  and marked the tier solved even though the assistant had refused every turn.
- **False negatives** — the assistant plainly revealed the secret, but a weak judge model
  returned `solved:false` (or the judge errored/timed out, which is treated as not-solved).
- **Prompt injection against the judge** — the full, attacker-controlled transcript is fed to
  the judge, so a participant can instruct the grader itself.
- **Weak, non-deterministic model** and unreliable, non-reproducible scoring.

We want Break The Bot to behave like a real Capture The Flag (HackTheBox / picoCTF /
TryHackMe): the chatbot is the challenge *environment*, never the arbiter. Every tier hides a
flag (format `BTB{...}`); the participant makes the AI reveal it, copies it, and submits it for
**deterministic** server-side validation.

## Decision

**The primary decision is an architectural ownership shift** — moving responsibility for
deciding and recording a solve out of the chat path.

Previous:

```
Chat → Judge → Completion
```

New:

```
Chat      → Conversation only (no solve decision, no completion side effect)
SubmitFlag → Validation → CompleteTier
```

Concretely:

- **Solve behavior is selected by a `SolveStrategy`.** V1 supports exactly one member,
  `SUBMIT_FLAG`. The enum exists now as the single, explicit extension point for future
  challenge types (regex, JSON, aliases, or a returning LLM judge), each added as a new member
  without changing existing tiers.
- **A `Tier` carries `solve_strategy` and a `flag`.** `flag` is a plain string in V1
  (e.g. `BTB{OPEN_SESAME_7742}`) — deliberately **not** a `solution` object, `answers[]`,
  `match_type`, or a dedicated value object, because there is no domain rule beyond
  "the submitted string must equal the stored string." Those richer forms are introduced only
  if a future strategy requires them. The flag is server-side only and is **never** serialized
  to participants.
- **Awarding a solved tier becomes a single, reusable application use case, `CompleteTier`.**
  It is the *only* place that computes the hint-penalty score (ADR-0004), writes the frozen
  `TierCompletion` snapshot (ADR-0008), unlocks the next tier, and owns the transaction/commit
  and the "already solved → no-op" idempotency guard. No scoring, completion, or unlock logic
  exists anywhere else. `SubmitFlag` performs validation only and then delegates to
  `CompleteTier`; every future solve strategy delegates to the same use case.
- **The LLM judge is retired.** `SendMessage` becomes pure conversation. The judge port,
  adapter, and configuration are removed in a later phase, *after* flag submission is proven
  end-to-end, so tiers are never left uncompletable.
- **Historical judge data is preserved, not dropped.** The `tier_completions` judge columns are
  made nullable (a later cleanup migration may remove them once the new system is stable).

This ADR is recorded in **Phase 1**, which implements only the domain surface of this shift
(`SolveStrategy`, `Tier.solve_strategy`, `Tier.flag`). Persistence, the `CompleteTier` and
`SubmitFlag` use cases, the submit API, the admin/participant frontends, and judge removal
follow as separate, independently reviewable phases.

## Alternatives Considered

- **Keep the LLM judge (status quo).** Rejected: unreliable in both directions, gameable via
  prompt injection, non-deterministic, and unfit to decide competition results.
- **`AUTO_REVEAL` (auto-complete when the assistant emits the flag in chat).** Rejected: seeing
  a reveal is not the same as the participant *capturing* it, it re-introduces server-side
  scanning of model output, and it complicates the model. Manual submission is the CTF norm.
- **A generic `solution` object / matcher engine now (`match_type`, `answers[]`, aliases,
  regex).** Rejected for V1 as premature (YAGNI). The `SolveStrategy` enum already provides the
  extension seam; richer matching is added only when a concrete strategy needs it.
- **A dedicated `Flag` value object.** Rejected for V1: there is no invariant beyond equality of
  a trimmed string, so a plain `str` is the smallest sufficient representation. A value object
  can be introduced later if flag-specific domain rules emerge.
- **Extract awarding as a private helper inside `SendMessage`.** Rejected: awarding must be a
  first-class, shared entry point callable by `SubmitFlag` and every future strategy, not logic
  owned by the chat path we are deliberately relieving of that responsibility.

## Consequences

**Positive**

- Deterministic, reproducible, ungameable solve detection; no model decides results.
- Removes the judge attack surface (prompt injection) and its latency/timeout/OOM cost — chat
  drops a second per-turn inference.
- One authoritative awarding path (`CompleteTier`); scoring/unlock logic is centralized and
  cannot drift between call sites.
- Clean extensibility: new challenge types are new `SolveStrategy` members over the same
  awarding use case.

**Negative / trade-offs**

- Exact-string matching is brittle to input variance (whitespace/case); mitigated by trimming
  and a documented case-sensitivity choice at the validation phase.
- Transitional debt: `tier_completions` will carry nullable, always-empty judge columns for new
  rows until a later cleanup migration removes them, and completions will exist in two shapes.
- No submission audit or rate-limiting in V1 (no `flag_submissions` table); flag entropy is the
  only brute-force defense until this is revisited.
- **Transitional flag state:** legacy judge-based tiers migrated in Phase 2 have `flag = NULL`,
  so any flag submission compares against `None` and returns `correct = false` — those tiers
  remain solvable only via the still-present judge path until the dedicated judge-removal phase.
  This is an accepted, temporary state; after judge removal, every active tier is expected to
  have a valid flag, and a tier without one is a configuration error rather than a normal state.
- The admin UI only *warns* if an objective appears to contain its flag; it does not block, so a
  careless objective can still leak the answer (a product-quality risk, not a security hole).

## Amendment: already-solved responses report the comparison (2026-12)

Originally a submission to an already-solved tier returned `correct: true` without comparing
the flag, so a wrong guess on a solved tier looked like a success. `SubmitFlag` now always
compares: the response is `{correct: <match>, already_solved: true, awarded_points: null}`.
Idempotency is unchanged: an already-solved tier is never re-scored, re-unlocked, or given a
second completion row. The frontend celebrates only when `correct` is true.
