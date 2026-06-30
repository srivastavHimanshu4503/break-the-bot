"""Async database engine and session factory (infrastructure adapter).

This module is the single place that knows how to connect to PostgreSQL. It owns the
SQLAlchemy `AsyncEngine` (which manages the connection pool) and the async session
factory. The rest of the application depends on the per-request session dependency
(see `session.py`), never on this module's internals.

Lifecycle: the engine is created once at application startup (FastAPI lifespan) and
disposed once at shutdown, so the connection pool is opened and closed exactly once per
process — never per request.
"""

from __future__ import annotations

import logging

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

# Process-wide singletons, initialized by open_engine() at startup.
_engine: AsyncEngine | None = None
_sessionmaker: async_sessionmaker[AsyncSession] | None = None


def open_engine(settings: Settings | None = None) -> None:
    """Create the async engine and session factory. Call once at startup.

    Creating the engine does NOT open a connection (the pool connects lazily on first
    use), so startup does not fail if the database is momentarily unavailable — that is
    reported truthfully by the readiness probe instead.
    """
    global _engine, _sessionmaker
    if _engine is not None:
        return  # idempotent: safe if called more than once
    settings = settings or get_settings()
    _engine = create_async_engine(
        settings.database_url,
        echo=settings.db_echo,
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        pool_pre_ping=settings.db_pool_pre_ping,
    )
    _sessionmaker = async_sessionmaker(
        bind=_engine,
        class_=AsyncSession,
        expire_on_commit=False,  # objects stay usable after commit (common web default)
        autoflush=False,
    )
    logger.info("Database engine initialized")


async def close_engine() -> None:
    """Dispose the engine and its connection pool. Call once at shutdown."""
    global _engine, _sessionmaker
    if _engine is not None:
        await _engine.dispose()
        logger.info("Database engine disposed")
    _engine = None
    _sessionmaker = None


def get_sessionmaker() -> async_sessionmaker[AsyncSession]:
    """Return the session factory, failing loudly if startup did not initialize it."""
    if _sessionmaker is None:
        raise RuntimeError(
            "Database engine not initialized. Ensure open_engine() runs at startup."
        )
    return _sessionmaker


async def check_database() -> bool:
    """Readiness check: run a trivial query. Returns True only if the DB answers."""
    if _engine is None:
        return False
    try:
        async with _engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return True
    except Exception as exc:  # surfaced via the readiness probe, never crashes the app
        logger.warning("Database readiness check failed: %s", exc)
        return False
