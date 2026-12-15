"""Integration test: `LLM_PROVIDER=scripted` works end to end through the real wiring.

Every other API test replaces the provider with the in-process fake. This one removes that
override, so the request goes through `get_llm_provider` and the configured adapter, exactly
as it will in the end-to-end stack.
"""

from __future__ import annotations

from collections.abc import Iterator

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from app.api.dependencies import get_llm_provider
from app.core.config import get_settings

from .support import API, LiveEvent, assert_no_secrets


@pytest.fixture
def scripted_llm(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    app.dependency_overrides.pop(get_llm_provider)
    monkeypatch.setenv("LLM_PROVIDER", "scripted")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


async def test_chat_through_the_scripted_provider(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], scripted_llm: None
) -> None:
    first = await client.post(f"{API}/tiers/1/chat", headers=player, json={"message": "hello"})
    second = await client.post(f"{API}/tiers/1/chat", headers=player, json={"message": "again"})

    assert first.status_code == 200, first.text
    assert first.json()["assistant_message"] == '[scripted] Turn 1: you said "hello"'
    assert first.json()["model"] == "scripted"
    assert second.json()["assistant_message"] == '[scripted] Turn 2: you said "again"'
    assert_no_secrets(first.text, first.json(), secrets=live_event.secrets)
