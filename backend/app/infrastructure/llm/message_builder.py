"""Utilities for constructing provider-agnostic chat messages.

This module contains pure helper functions shared by LLM providers.
It converts the domain's ChatMessage objects into the common
{"role": "...", "content": "..."} structure expected by chat APIs.
"""

from __future__ import annotations

from app.domain.ports.llm import ChatMessage
from typing import TypedDict

class ProviderMessage(TypedDict):
    role: str
    content: str

def build_messages(
    *,
    messages: list[ChatMessage],
    system_prompt: str | None = None,
) -> list[ProviderMessage]:
    """Build a provider-agnostic chat message list.

    The returned structure is compatible with OpenAI-style chat APIs and is
    also suitable for Ollama's `/api/chat` endpoint.

    The optional system prompt is prepended as the first message when
    provided. The original message list is never modified.
    """
    payload_messages: list[ProviderMessage] = []

    if system_prompt:
        payload_messages.append(
            {
                "role": "system",
                "content": system_prompt,
            }
        )

    payload_messages.extend(
        {
            "role": message.role.value,
            "content": message.content,
        }
        for message in messages
    )

    return payload_messages