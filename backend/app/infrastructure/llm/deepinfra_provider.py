"""DeepInfra implementation of the LLMProvider port.

The only place that knows about DeepInfra's HTTP API. Uses httpx to call the
OpenAI-compatible `/chat/completions` endpoint. Vendor/library errors are
translated into the domain's `LLMError` / `LLMUnavailableError`, and results
are returned as the domain's `LLMResult`, so no DeepInfra or httpx type ever
escapes this adapter.
"""

from __future__ import annotations

import asyncio
import logging

import httpx

from app.domain.ports.llm import (
    ChatMessage,
    LLMError,
    LLMResult,
    LLMUnavailableError,
)
from app.infrastructure.llm.message_builder import build_messages

logger = logging.getLogger(__name__)

# ---- DeepInfra API constants ------------------------------------------------

_CHAT_COMPLETIONS_ENDPOINT = "/chat/completions"
_DEFAULT_MAX_COMPLETION_TOKENS = 300

# Maximum number of concurrent DeepInfra requests.
# Can be moved to Settings in a future milestone if required.
_DEFAULT_CONCURRENT_REQUESTS = 30


class DeepInfraProvider:
    """Concrete LLMProvider backed by the DeepInfra Chat Completions API."""

    def __init__(
        self,
        *,
        api_key: str,
        base_url: str,
        model: str,
        timeout_seconds: float,
        prompt_caching: bool = True,
    ) -> None:
        self._api_key = api_key
        self._base_url = base_url.rstrip("/")
        self._model = model
        self._timeout = timeout_seconds
        self._prompt_caching = prompt_caching

        # Prevent excessive concurrent requests to DeepInfra.
        self._limiter = asyncio.Semaphore(_DEFAULT_CONCURRENT_REQUESTS)

        # Reusable HTTP client (connection pooling + keep-alive).
        self._client = httpx.AsyncClient(
            base_url=self._base_url,
            timeout=self._timeout,
            headers={
                "Authorization": f"Bearer {self._api_key}",
                "Content-Type": "application/json",
            },
        )

    async def aclose(self) -> None:
        """Release resources held by the shared HTTP client."""
        await self._client.aclose()

    async def generate(
        self,
        *,
        messages: list[ChatMessage],
        system_prompt: str | None = None,
        model: str | None = None,
    ) -> LLMResult:
        """Generate a chat completion using DeepInfra."""

        payload_messages = build_messages(
            messages=messages,
            system_prompt=system_prompt,
        )

        used_model = model if model is not None else self._model

        payload = {
            "model": used_model,
            "messages": payload_messages,
            "max_tokens": _DEFAULT_MAX_COMPLETION_TOKENS,
            "stream": False,
        }

        try:
            async with self._limiter:
                response = await self._client.post(
                    _CHAT_COMPLETIONS_ENDPOINT,
                    json=payload,
                )
        except httpx.HTTPError as exc:
            logger.warning(
                "DeepInfra request failed",
                extra={
                    "provider": "deepinfra",
                    "model": used_model,
                    "error": str(exc),
                },
            )
            raise LLMUnavailableError("The LLM provider is unavailable.") from exc

        if response.status_code != httpx.codes.OK:
            logger.warning(
                "DeepInfra returned an error",
                extra={
                    "provider": "deepinfra",
                    "model": used_model,
                    "status_code": response.status_code,
                    "response": response.text[:200],
                },
            )
            raise LLMError(f"LLM provider error (HTTP {response.status_code}).")

        try:
            data = response.json()
            choices = data.get("choices")
            if not choices:
                raise LLMError("DeepInfra returned no choices.")

            message = choices[0].get("message")

            if not message:
                raise LLMError("DeepInfra returned an invalid response.")

            content = message.get("content")

            if content is None:
                raise LLMError("DeepInfra returned an empty message.")

            # Safely inspect prompt cache metadata if returned in usage.
            usage = data.get("usage")
            if isinstance(usage, dict):
                prompt_tokens_details = usage.get("prompt_tokens_details")
                cached_tokens = (
                    prompt_tokens_details.get("cached_tokens")
                    if isinstance(prompt_tokens_details, dict)
                    else usage.get("cached_tokens")
                )
                if cached_tokens is not None:
                    logger.debug(
                        "DeepInfra prompt cache usage",
                        extra={
                            "provider": "deepinfra",
                            "model": used_model,
                            "cached_tokens": cached_tokens,
                            "prompt_tokens": usage.get("prompt_tokens"),
                            "total_tokens": usage.get("total_tokens"),
                        },
                    )
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise LLMError("Malformed response from the LLM provider.") from exc

        return LLMResult(
            content=content,
            model=data.get("model", used_model),
        )

    async def health_check(self) -> bool:
        try:
            response = await self._client.post(
                _CHAT_COMPLETIONS_ENDPOINT,
                json={
                    "model": self._model,
                    "messages": [
                        {
                            "role": "user",
                            "content": "ping",
                        }
                    ],
                    "max_tokens": 1,
                    "stream": False,
                },
            )

            return response.status_code == httpx.codes.OK

        except httpx.HTTPError:
            return False
