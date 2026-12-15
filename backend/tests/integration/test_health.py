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
    database_url: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Builds its own app instead of using the `app` fixture: the engine is a process-wide
    # singleton, and this test needs it bound to a database that does not exist.
    from app.main import create_app

    monkeypatch.setenv("DATABASE_URL", UNREACHABLE_DATABASE_URL)
    get_settings.cache_clear()
    try:
        application = create_app(get_settings())
        async with LifespanManager(application):
            transport = ASGITransport(app=application)
            async with AsyncClient(transport=transport, base_url="http://test") as http:
                ready = await http.get("/readyz")
                live = await http.get("/healthz")
    finally:
        get_settings.cache_clear()

    assert ready.status_code == 503
    assert ready.json() == {"status": "degraded", "checks": {"postgres": "unavailable"}}
    assert live.status_code == 200
