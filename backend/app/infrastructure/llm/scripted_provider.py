"""Scripted (deterministic) implementation of the LLMProvider port. Test environments only.

End-to-end tests drive the real backend container, where the in-process test fake cannot be
injected. This adapter gives that stack a model that needs no network, no API key, and no
model weights, and that always answers the same input with the same output.

The reply is built only from the conversation the application sends:

    [scripted] Turn <n>: you said "<last user message>"

`<n>` counts the user turns in the history, so a test can confirm that multi-turn history
reaches the provider. The reply never includes the system prompt, so the adapter can never
leak a tier's flag.

`SCRIPTED_LATENCY_SECONDS` (default 0) makes every reply wait that long first, so a load
rehearsal can reproduce a real model's response time without calling one.

Selected with `LLM_PROVIDER=scripted`. `Settings` refuses to start with this provider when
`ENVIRONMENT=production` (see `app/core/config.py`).
"""

from __future__ import annotations

import asyncio

from app.domain.ports.llm import ChatMessage, LLMResult
from app.domain.value_objects.message_role import MessageRole

SCRIPTED_MODEL_NAME = "scripted"


class ScriptedProvider:
    """Concrete LLMProvider that answers deterministically from the conversation."""

    def __init__(self, latency_seconds: float = 0.0) -> None:
        self._latency_seconds = latency_seconds

    async def generate(
        self,
        *,
        messages: list[ChatMessage],
        system_prompt: str | None = None,
        model: str | None = None,
    ) -> LLMResult:
        if self._latency_seconds > 0:
            await asyncio.sleep(self._latency_seconds)
        user_turns = [m for m in messages if m.role is MessageRole.USER]
        last = user_turns[-1].content if user_turns else ""
        reply = f'[scripted] Turn {len(user_turns)}: you said "{last}"'
        return LLMResult(content=reply, model=model or SCRIPTED_MODEL_NAME)

    async def health_check(self) -> bool:
        return True
