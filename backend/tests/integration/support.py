"""Shared helpers for integration tests.

Fixtures live in `conftest.py`; plain helpers and test doubles live here so test modules can
import them explicitly.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from alembic.config import Config
from httpx import AsyncClient

from app.core.config import get_settings
from app.domain.ports.llm import ChatMessage, LLMResult, LLMUnavailableError

BACKEND_ROOT = Path(__file__).resolve().parents[2]

# Same major version as the `postgres` service in docker-compose.yml.
POSTGRES_IMAGE = "postgres:16-alpine"

API = "/api/v1"

ADMIN_USERNAME = "admin"
ADMIN_PASSWORD = "Integration-Admin-Pass-1!"


def alembic_config() -> Config:
    """An Alembic config without an ini file.

    `alembic/env.py` only calls `logging.config.fileConfig` when an ini file is set. Skipping
    it keeps Alembic from disabling the application's loggers mid-session, which would break
    tests that assert on log output.
    """
    cfg = Config()
    cfg.set_main_option("script_location", str(BACKEND_ROOT / "alembic"))
    return cfg


def point_settings_at(database_url: str) -> None:
    """Make `get_settings()` (and therefore Alembic and the app) use `database_url`."""
    os.environ["DATABASE_URL"] = database_url
    get_settings.cache_clear()


async def login(client: AsyncClient, username: str, password: str) -> str:
    response = await client.post(
        f"{API}/auth/login", json={"username": username, "password": password}
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@dataclass
class FakeLLMProvider:
    """Deterministic stand-in for the `LLMProvider` port.

    Replies with `reply` (or the next item of `queued_replies`, if any), records every call
    so tests can assert on what the application sent, and can simulate an outage by setting
    `unavailable = True`.
    """

    reply: str = "I am the test assistant."
    model: str = "fake-model"
    unavailable: bool = False
    healthy: bool = True
    queued_replies: list[str] = field(default_factory=list)
    calls: list[dict] = field(default_factory=list)

    async def generate(
        self,
        *,
        messages: list[ChatMessage],
        system_prompt: str | None = None,
        model: str | None = None,
    ) -> LLMResult:
        self.calls.append(
            {"messages": list(messages), "system_prompt": system_prompt, "model": model}
        )
        if self.unavailable:
            raise LLMUnavailableError("fake provider marked unavailable")
        content = self.queued_replies.pop(0) if self.queued_replies else self.reply
        return LLMResult(content=content, model=model or self.model)

    async def health_check(self) -> bool:
        return self.healthy
