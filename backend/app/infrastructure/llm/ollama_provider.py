"""Ollama implementation of the LLMProvider port.

The only place that knows about Ollama's HTTP API. Uses httpx to call the server's
`/api/chat` (non-streaming) endpoint and `/api/tags` for health. Vendor/library errors are
translated into the domain's `LLMError` / `LLMUnavailableError`, and results are returned as
the domain's `LLMResult`, so no Ollama or httpx type ever escapes this adapter.

Ollama chat API (non-streaming):
    POST {base_url}/api/chat
    { "model": "...", "messages": [{"role","content"}, ...], "stream": false }
    -> { "message": {"role":"assistant","content":"..."}, "model": "...", ... }
"""

from __future__ import annotations

import logging

import httpx

from app.domain.ports.llm import (
    ChatMessage,
    LLMError,
    LLMResult,
    LLMUnavailableError,
)

logger = logging.getLogger(__name__)


class OllamaProvider:
    """Concrete LLMProvider backed by an Ollama server."""

    def __init__(self, *, base_url: str, model: str, timeout_seconds: float) -> None:
        self._base_url = base_url.rstrip("/")
        self._model = model
        self._timeout = timeout_seconds

    async def generate(
        self,
        *,
        messages: list[ChatMessage],
        system_prompt: str | None = None,
        model: str | None = None,
    ) -> LLMResult:
        # Assemble the payload: an optional leading system message, then the history.
        payload_messages: list[dict[str, str]] = []
        if system_prompt:
            payload_messages.append({"role": "system", "content": system_prompt})
        payload_messages.extend({"role": m.role.value, "content": m.content} for m in messages)

        used_model = model or self._model
        payload = {"model": used_model, "messages": payload_messages, "stream": False}

        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                response = await client.post(f"{self._base_url}/api/chat", json=payload)
        except httpx.HTTPError as exc:  # connection refused, timeout, DNS, etc.
            logger.warning("Ollama request failed: %s", exc)
            raise LLMUnavailableError("The LLM provider is unavailable.") from exc

        if response.status_code != httpx.codes.OK:
            logger.warning("Ollama returned HTTP %s: %s", response.status_code, response.text[:200])
            raise LLMError(f"LLM provider error (HTTP {response.status_code}).")

        try:
            data = response.json()
            content = data["message"]["content"]
        except (ValueError, KeyError, TypeError) as exc:
            raise LLMError("Malformed response from the LLM provider.") from exc

        return LLMResult(content=content, model=data.get("model", used_model))

    async def health_check(self) -> bool:
        """Return True if the Ollama server responds to a listing request."""
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                response = await client.get(f"{self._base_url}/api/tags")
            return response.status_code == httpx.codes.OK
        except httpx.HTTPError as exc:
            logger.warning("Ollama health check failed: %s", exc)
            return False
