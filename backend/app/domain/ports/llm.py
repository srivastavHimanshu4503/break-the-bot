"""LLM provider port (interface).

Business logic depends only on this abstraction — never on Ollama (or any other vendor).
Concrete providers (Ollama first; OpenAI/Anthropic/Azure/Gemini later) implement it in the
infrastructure layer and are selected by configuration (ADR-0006). The port is history-aware:
callers pass the full ordered conversation, plus an optional server-side system prompt that is
never exposed to participants.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from app.domain.value_objects.message_role import MessageRole


class LLMError(Exception):
    """Base error for any LLM provider failure."""


class LLMUnavailableError(LLMError):
    """The provider could not be reached or timed out."""


@dataclass(frozen=True)
class ChatMessage:
    """One turn in a conversation sent to / received from the model."""

    role: MessageRole
    content: str


@dataclass(frozen=True)
class LLMResult:
    """The model's reply plus which model produced it."""

    content: str
    model: str


class LLMProvider(Protocol):
    """Abstraction over a chat-completion model."""

    async def generate(
        self,
        *,
        messages: list[ChatMessage],
        system_prompt: str | None = None,
        model: str | None = None,
    ) -> LLMResult:
        """Produce a reply given the conversation history and an optional system prompt.

        Raises `LLMUnavailableError` if the provider is unreachable/times out, or a more
        specific `LLMError` for other provider failures.
        """
        ...

    async def health_check(self) -> bool:
        """Return True if the provider is reachable and usable."""
        ...
