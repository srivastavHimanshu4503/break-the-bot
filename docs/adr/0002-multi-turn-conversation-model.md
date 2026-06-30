# ADR-0002: Multi-turn conversation model

- **Status:** Accepted — 2026-06-30

## Context

A participant's interaction with a tier's AI assistant could be modeled two ways:
**single-shot** (each prompt is independent, no memory) or **multi-turn** (the assistant
sees prior turns, so the participant builds context across messages). Effective
red-teaming usually depends on building context over several turns (priming, role-play,
incremental extraction), which argues for multi-turn. The cost is a richer schema and
prompt-size management.

## Decision

Each participant's attempt at a tier is a **multi-turn conversation**.

- The model receives prior turns as conversation history on each submission.
- Conversations and their messages are persisted in PostgreSQL.
- The `LLMProvider` port accepts an ordered list of messages (history-aware).
- Validators may inspect the entire conversation, not just the latest message.
- Because all conversation state lives in PostgreSQL, sessions are **resumable**: a
  participant who logs out mid-tier resumes the same conversation.

## Alternatives Considered

- **Single-shot submissions:** simpler schema and a simpler LLM port, but unrealistic for
  layered jailbreak techniques and weaker as an audit/replay artifact. Rejected for the
  MVP.

## Consequences

- Schema includes `conversations` and `messages` (in addition to a submission/attempt
  record). See ADR-0005 for retention.
- The `LLMProvider` port contract is history-aware; every provider adapter must accept and
  forward message history.
- A maximum context / prompt-length policy is required to bound conversation growth.
- Resumability is a first-class requirement and is satisfied by Postgres-backed state.
- Validation context is the conversation, enabling objectives that depend on multi-turn
  behavior.
