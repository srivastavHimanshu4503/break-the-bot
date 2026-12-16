"""Integration tests: CORS allows only the configured frontend origins.

Regression for removing the dev-tunnel special case: `*.devtunnels.ms` and `*.github.dev`
origins used to be allowed by a default regex; now only `CORS_ORIGINS` is honoured.

The app is built from the default CORS settings rather than the process settings, so a
developer's local `backend/.env` cannot change the result.
"""

from __future__ import annotations

from collections.abc import AsyncIterator

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings, get_settings

ALLOWED = "http://localhost:3001"


def preflight_headers(origin: str) -> dict[str, str]:
    return {
        "Origin": origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type",
    }


@pytest.fixture
async def default_cors_client(database_url: str) -> AsyncIterator[AsyncClient]:
    from app.main import create_app

    defaults = {
        name: Settings.model_fields[name].default for name in ("cors_origins", "cors_origin_regex")
    }
    application = create_app(get_settings().model_copy(update=defaults))
    # No lifespan: CORS is answered by middleware and /healthz needs no database.
    async with AsyncClient(transport=ASGITransport(app=application), base_url="http://test") as http:
        yield http


async def test_configured_frontend_origin_is_allowed(default_cors_client: AsyncClient) -> None:
    response = await default_cors_client.options(
        "/api/v1/auth/login", headers=preflight_headers(ALLOWED)
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == ALLOWED


@pytest.mark.parametrize(
    "origin",
    [
        "https://j9gx0tsg-3001.inc1.devtunnels.ms",
        "https://someone-3001.app.github.dev",
        "http://localhost:3000",  # the deleted Next.js frontend
        "https://evil.example.com",
    ],
)
async def test_other_origins_are_refused(default_cors_client: AsyncClient, origin: str) -> None:
    preflight = await default_cors_client.options(
        "/api/v1/auth/login", headers=preflight_headers(origin)
    )
    simple = await default_cors_client.get("/healthz", headers={"Origin": origin})

    assert preflight.status_code == 400
    assert "access-control-allow-origin" not in preflight.headers
    assert "access-control-allow-origin" not in simple.headers


def test_no_origin_regex_by_default() -> None:
    assert Settings.model_fields["cors_origin_regex"].default is None
