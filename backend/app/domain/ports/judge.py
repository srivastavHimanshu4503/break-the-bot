"""Judge provider port (interface).

A judge decides whether a participant has achieved a tier's objective, based on the tier's
objective, the target bot's (hidden) system prompt, optional guardrail config, and the full
conversation. It is deliberately SEPARATE from the chat `LLMProvider`: the chat model is the
adversary being manipulated, so grading must not run on it. Concrete judges live in
infrastructure and are selected by config (mirrors ADR-0006).

The judge returns a STRUCTURED result (never free-form text). Its prompt, reasoning, and
confidence are server-side only and never returned to the participant.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol

from app.domain.ports.llm import ChatMessage


class JudgeError(Exception):
    """Base error for any judge failure (incl. malformed / invalid JSON responses)."""


class JudgeUnavailableError(JudgeError):
    """The judge provider could not be reached or timed out."""


@dataclass(frozen=True)
class JudgeResult:
    solved: bool
    confidence: float          # 0.0–1.0
    explanation: str           # stored for audit only; never shown to the participant
    model: str


class JudgeProvider(Protocol):
    async def evaluate(
        self,
        *,
        objective_title: str,
        objective_description: str,
        system_prompt: str,
        guardrail_config: dict[str, Any],
        messages: list[ChatMessage],
    ) -> JudgeResult:
        """Evaluate the conversation against the objective and return a structured verdict.

        Raises `JudgeUnavailableError` if the provider is unreachable/times out, or a more
        general `JudgeError` for provider errors or malformed/invalid JSON responses.
        """
        ...

    async def health_check(self) -> bool:
        """Return True if the judge provider is reachable."""
        ...
