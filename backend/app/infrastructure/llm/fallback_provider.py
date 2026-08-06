"""Fallback implementation of the LLMProvider port supporting an ordered provider chain."""

from __future__ import annotations

import logging
from typing import Sequence

from app.domain.ports.llm import (
    ChatMessage,
    LLMError,
    LLMProvider,
    LLMResult,
    LLMUnavailableError,
)

logger = logging.getLogger(__name__)


class FallbackProvider(LLMProvider):
    """Tries providers in an ordered chain, falling back on LLMUnavailableError."""

    def __init__(
        self,
        providers: Sequence[LLMProvider] | None = None,
        *,
        primary: LLMProvider | None = None,
        secondary: LLMProvider | None = None,
    ) -> None:
        if providers is not None:
            self._providers: list[LLMProvider] = list(providers)
        elif primary is not None and secondary is not None:
            self._providers = [primary, secondary]
        else:
            raise ValueError(
                "FallbackProvider requires either a 'providers' sequence or both 'primary' and 'secondary'."
            )

        if not self._providers:
            raise ValueError("FallbackProvider requires at least one provider in the chain.")

    @property
    def providers(self) -> list[LLMProvider]:
        """Return a copy of the ordered provider chain."""
        return list(self._providers)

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
        """Produce a reply by attempting providers sequentially until one succeeds.

        Fallback ONLY occurs when the current provider raises LLMUnavailableError.
        If any provider raises LLMError (non-unavailable error), it is re-raised
        immediately without invoking remaining providers.
        """
        last_unavailable_error: LLMUnavailableError | None = None

        for index, provider in enumerate(self._providers):
            provider_name = type(provider).__name__

            try:
                return await self._call_provider(
                    provider,
                    messages=messages,
                    system_prompt=system_prompt,
                    model=model,
                )
            except LLMUnavailableError as exc:
                last_unavailable_error = exc
                is_last = index == len(self._providers) - 1

                if not is_last:
                    next_provider = self._providers[index + 1]
                    next_name = type(next_provider).__name__

                    logger.warning(
                        "%s unavailable. Switching to %s.",
                        provider_name,
                        next_name,
                        extra={
                            "provider_failed": provider_name,
                            "provider_selected": next_name,
                            "reason": str(exc),
                        },
                    )

                    # TODO(admin-notification): Trigger admin notification when:
                    # - DeepInfra balance exhausted
                    # - DeepInfra quota exhausted
                else:
                    logger.exception(
                        "All LLM providers in fallback chain are unavailable.",
                        extra={
                            "provider_failed": provider_name,
                            "chain_length": len(self._providers),
                            "reason": str(exc),
                        },
                    )

            except LLMError:
                # Non-recoverable request-level error: do NOT fallback, fail immediately.
                raise

        if last_unavailable_error is not None:
            raise last_unavailable_error

        raise LLMUnavailableError("No LLM providers available.")

    async def health_check(self) -> bool:
        """Return True if at least one provider in the chain is healthy."""
        for provider in self._providers:
            try:
                if await provider.health_check():
                    return True
            except Exception:
                continue
        return False