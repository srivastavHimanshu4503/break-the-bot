# ADR-0006: LLM provider abstraction (Ollama first, future providers via adapters)

- **Status:** Accepted — 2026-06-30
- **Reaffirms:** the "AI Provider Integration" principle in CLAUDE.md.

## Context

Break the Bot is an AI platform that must support multiple LLM providers over time —
initially **Ollama** (self-hosted, free), and later potentially OpenAI, Anthropic, Gemini,
and Azure OpenAI — without rewriting business logic each time. The backend must remain
independent of any specific LLM runtime.

## Decision

- Application/business logic depends only on an abstract **`LLMProvider` port** (interface).
- **The application layer is provider-agnostic and location-agnostic.** A provider may
  execute locally (Ollama), remotely (OpenAI, Anthropic, Gemini), or via a self-hosted
  inference server (vLLM, TGI), without requiring changes to application logic. The backend
  never knows — and must never depend on — whether the model runs locally or in the cloud.
- **Concrete provider adapters live in the infrastructure layer.** Ollama is the first
  adapter. Additional providers are added as new adapters implementing the same port.
- The active provider and model are selected by **configuration** and referenced per tier
  (different tiers may use different models/guardrail strength).
- The port is **history-aware** (accepts a list of messages), per ADR-0002.
- **Ollama is treated as an external AI service, similar to a database.** It runs in its own
  container; the backend communicates with it over HTTP across the Docker network. The
  backend never imports or embeds Ollama directly, and **no Ollama-specific logic exists
  anywhere outside the Ollama adapter.**
- Provider-specific differences are handled inside adapters and surfaced through capability
  flags, never leaked into application logic.

## Alternatives Considered

- **Direct SDK coupling (call a provider's client from business logic):** fastest to write
  once, but locks the platform to one vendor and violates the dependency rule. Rejected.

## Consequences

- Providers are swappable with no change to application logic — only configuration and a new
  adapter.
- A single normalization boundary defines the message/usage/error shapes the app sees.
- Each adapter must support multi-turn history and translate provider-specific behavior.
- The backend has no compile-time or runtime dependency on any specific LLM SDK in its core;
  such dependencies are confined to infrastructure adapters.
