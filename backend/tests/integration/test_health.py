"""Integration tests for the liveness and readiness probes.

Readiness must reflect the truth about its dependencies (CLAUDE.md): it reports `ok` only
when PostgreSQL actually answers, and returns 503 without crashing when it does not.
Liveness is independent of the database.
"""

from __future__ import annotations

import pytest
from asgi_lifespan import LifespanManager
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings

# Nothing listens on port 1, so connections are refused immediately.
UNREACHABLE_DATABASE_URL = "postgresql+asyncpg://btb:btb@127.0.0.1:1/btb"


async def test_healthz_reports_service_identity(client: AsyncClient) -> None:
    response = await client.get("/healthz")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "break-the-bot-backend",
        "environment": "test",
    }


async def test_readyz_is_ok_when_postgres_answers(client: AsyncClient) -> None:
    response = await client.get("/readyz")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "checks": {"postgres": "ok"}}


async def test_health_probes_are_not_versioned_under_api_prefix(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/healthz")).status_code == 404
    assert (await client.get("/api/v1/readyz")).status_code == 404


async def test_readyz_returns_503_and_healthz_stays_up_when_postgres_is_unreachable(
    database_url: str,
) -> None:
    # Builds its own app instead of using the `app` fixture: the engine is a process-wide
    # singleton, and this test needs it bound to a database that does not exist.
    from app.main import create_app

    settings = get_settings().model_copy(update={"database_url": UNREACHABLE_DATABASE_URL})
    ready, live = await _probe(create_app(settings))

    assert ready.status_code == 503
    assert ready.json() == {"status": "degraded", "checks": {"postgres": "unavailable"}}
    assert live.status_code == 200


async def test_create_app_opens_the_engine_from_the_settings_it_was_given(
    database_url: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Regression: the lifespan used to ignore `create_app(settings)` and read the cached
    process settings instead. Here the process environment points at a dead database, and
    only the explicitly passed settings point at the real one."""
    from app.main import create_app

    explicit = get_settings().model_copy(update={"database_url": database_url})
    monkeypatch.setenv("DATABASE_URL", UNREACHABLE_DATABASE_URL)
    get_settings.cache_clear()
    try:
        ready, _ = await _probe(create_app(explicit))
    finally:
        monkeypatch.setenv("DATABASE_URL", database_url)
        get_settings.cache_clear()

    assert ready.status_code == 200
    assert ready.json() == {"status": "ok", "checks": {"postgres": "ok"}}


async def _probe(application) -> tuple:
    async with LifespanManager(application):
        transport = ASGITransport(app=application)
        async with AsyncClient(transport=transport, base_url="http://test") as http:
            return await http.get("/readyz"), await http.get("/healthz")
