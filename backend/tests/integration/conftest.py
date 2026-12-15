"""Integration test fixtures (ADR-0012).

Integration tests exercise the real HTTP boundary: the app built by `create_app()`, real
routing, real dependency wiring, real SQLAlchemy repositories, and a real PostgreSQL 16
database migrated to head with Alembic. Only the LLM is replaced, at its port, by a
deterministic fake so results are reproducible and no external service is ever called.

Lifecycle:

- **Session:** one disposable PostgreSQL container (Testcontainers) is started, the process
  environment is pinned to known test values, and the schema is migrated to head once.
- **Per test:** a fresh app is built and its lifespan runs, opening the engine on the test's
  own event loop (asyncpg connections are bound to the loop that created them). Every table
  is truncated and the chat rate limiter is reset before the test body runs, so no state
  leaks between tests even after a failure.

Docker must be running. If it is not, the session fails loudly rather than skipping, per the
testing policy in CLAUDE.md.
"""

from __future__ import annotations

from collections.abc import AsyncIterator, Awaitable, Callable, Iterator

import pytest
from alembic import command
from asgi_lifespan import LifespanManager
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from testcontainers.community.postgres import PostgresContainer

from app.core.config import get_settings

from .support import (
    ADMIN_PASSWORD,
    ADMIN_USERNAME,
    API,
    POSTGRES_IMAGE,
    FakeLLMProvider,
    LiveEvent,
    alembic_config,
    bearer,
    build_live_event,
    enroll,
    login,
    point_settings_at,
)

# Every setting that changes behavior is pinned, so a developer's local backend/.env (which
# pydantic-settings would otherwise read) cannot change test outcomes. Environment variables
# take precedence over the .env file.
_PINNED_ENV = {
    "ENVIRONMENT": "test",
    "LOG_JSON": "false",
    "LOG_LEVEL": "WARNING",
    "JWT_SECRET_KEY": "integration-test-secret-not-for-production",
    "JWT_ALGORITHM": "HS256",
    "ACCESS_TOKEN_EXPIRE_MINUTES": "60",
    "CHAT_RATE_LIMIT_REQUESTS": "6",
    "CHAT_RATE_LIMIT_WINDOW_SECONDS": "60",
    # The LLM is overridden at the port. These values make any accidental real call fail
    # immediately instead of reaching a network service.
    "LLM_PROVIDER": "ollama",
    "OLLAMA_BASE_URL": "http://127.0.0.1:9",
    "DEEPINFRA_API_KEY": "",
    "GROQ_API_KEY": "",
}


# --- Session fixtures -----------------------------------------------------------------------


@pytest.fixture(scope="session")
def postgres_container() -> Iterator[PostgresContainer]:
    with PostgresContainer(POSTGRES_IMAGE, driver="asyncpg") as container:
        yield container


@pytest.fixture(scope="session")
def database_url(postgres_container: PostgresContainer) -> Iterator[str]:
    """Pin the environment, then migrate the session database to head once."""
    url = postgres_container.get_connection_url()
    with pytest.MonkeyPatch.context() as mp:
        for key, value in _PINNED_ENV.items():
            mp.setenv(key, value)
        mp.setenv("DATABASE_URL", url)
        get_settings.cache_clear()
        command.upgrade(alembic_config(), "head")
        yield url
    get_settings.cache_clear()


# --- Per-test fixtures ----------------------------------------------------------------------


@pytest.fixture
def fake_llm() -> FakeLLMProvider:
    return FakeLLMProvider()


async def _reset_database() -> None:
    import app.infrastructure.db.models  # noqa: F401  (registers every table on Base.metadata)
    from app.infrastructure.db.base import Base
    from app.infrastructure.db.engine import get_sessionmaker

    tables = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    async with get_sessionmaker()() as session:
        await session.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
        await session.commit()


@pytest.fixture
async def app(database_url: str, fake_llm: FakeLLMProvider) -> AsyncIterator[FastAPI]:
    """A fresh application with a clean database and the fake LLM bound to the port."""
    from app.api.dependencies import get_chat_rate_limiter, get_llm_provider
    from app.main import create_app

    point_settings_at(database_url)
    application = create_app(get_settings())
    application.dependency_overrides[get_llm_provider] = lambda: fake_llm

    async with LifespanManager(application):
        await _reset_database()
        get_chat_rate_limiter().reset()
        yield application


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as http:
        yield http


@pytest.fixture
async def admin_credentials(app: FastAPI) -> tuple[str, str]:
    """Create the administrator.

    There is deliberately no HTTP endpoint for creating an admin (it is bootstrapped
    out-of-band by `scripts/create_admin.py`), so this uses the same `CreateAdmin` use case
    and adapters as that script.
    """
    from app.application.users.create_admin import CreateAdmin
    from app.application.users.create_user import CreateUser
    from app.infrastructure.db.engine import get_sessionmaker
    from app.infrastructure.db.repositories.otp_repository import SQLAlchemyOTPRepository
    from app.infrastructure.db.repositories.user_repository import SQLAlchemyUserRepository
    from app.infrastructure.db.unit_of_work import SqlAlchemyUnitOfWork
    from app.infrastructure.security.password_hasher import Argon2PasswordHasher

    async with get_sessionmaker()() as session:
        users = SQLAlchemyUserRepository(session)
        await CreateAdmin(
            users=users,
            create_user=CreateUser(
                users=users,
                otp=SQLAlchemyOTPRepository(session),
                password_hasher=Argon2PasswordHasher(),
                uow=SqlAlchemyUnitOfWork(session),
            ),
        ).execute(username=ADMIN_USERNAME, password=ADMIN_PASSWORD)
    return ADMIN_USERNAME, ADMIN_PASSWORD


@pytest.fixture
async def admin_headers(
    client: AsyncClient, admin_credentials: tuple[str, str]
) -> dict[str, str]:
    return bearer(await login(client, *admin_credentials))


@pytest.fixture
def create_participant(
    client: AsyncClient, admin_headers: dict[str, str]
) -> Callable[[str], Awaitable[dict[str, str]]]:
    """Factory: create a participant through the admin API and return its auth headers."""

    async def _create(username: str = "alice") -> dict[str, str]:
        response = await client.post(
            f"{API}/admin/users", headers=admin_headers, json={"username": username}
        )
        assert response.status_code == 201, response.text
        password = response.json()["one_time_password"]
        return bearer(await login(client, username, password))

    return _create


@pytest.fixture
async def live_event(client: AsyncClient, admin_headers: dict[str, str]) -> LiveEvent:
    """A live event with three tiers and hints (see `support.LiveEvent`)."""
    return await build_live_event(client, admin_headers)


@pytest.fixture
async def player(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> dict[str, str]:
    """A participant enrolled in `live_event`, currently on tier 1."""
    headers = await create_participant("alice")
    await enroll(client, headers)
    return headers
