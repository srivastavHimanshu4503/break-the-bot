"""Fallback implementation of the LLMProvider port."""

from __future__ import annotations

import logging

from app.domain.ports.llm import (
    ChatMessage,
    LLMProvider,
    LLMResult,
    LLMUnavailableError,
)

logger = logging.getLogger(__name__)


class FallbackProvider(LLMProvider):
    """Tries a primary provider before falling back to a secondary provider."""

    def __init__(
        self,
        *,
        primary: LLMProvider,
        secondary: LLMProvider,
    ) -> None:
        self._primary = primary
        self._secondary = secondary

    async def _call_provider(
        self,
        provider: LLMProvider,
        *,
        messages: list[ChatMessage],
        system_prompt: str | None,
        model: str | None,
    ) -> LLMResult:
        return await provider.generate(
            messages=messages,
            system_prompt=system_prompt,
            model=model,
        )

    async def generate(
        self,
        *,
        messages: list[ChatMessage],
        system_prompt: str | None = None,
        model: str | None = None,
    ) -> LLMResult:
        """Generate a completion using the primary provider, falling back if necessary."""

        try:
            return await self._call_provider(
                self._primary,
                messages=messages,
                system_prompt=system_prompt,
                model=model,
            )

        except LLMUnavailableError as primary_error:
            logger.warning(
                "Primary LLM provider unavailable. Falling back.",
                extra={
                    "primary_provider": type(self._primary).__name__,
                    "secondary_provider": type(self._secondary).__name__,
                },
            )

            try:
                return await self._call_provider(
                    self._secondary,
                    messages=messages,
                    system_prompt=system_prompt,
                    model=model,
                )

            except LLMUnavailableError:
                logger.exception(
                    "Both LLM providers are unavailable.",
                    extra={
                        "primary_provider": type(self._primary).__name__,
                        "secondary_provider": type(self._secondary).__name__,
                    },
                )
                raise primary_error

    async def health_check(self) -> bool:
        """Return True if at least one provider is healthy."""

        if await self._primary.health_check():
            return True

        return await self._secondary.health_check()