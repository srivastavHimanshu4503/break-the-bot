"""Request-scoped database session dependency.

`get_db` yields one `AsyncSession` for the lifetime of a single request and guarantees it
is closed afterward, even if the request raises. FastAPI routes and (later) use cases
obtain a session via `Depends(get_db)` — this is the seam the Repository Pattern will plug
into in a future milestone. Application code never constructs sessions directly.

This dependency is the intended, documented session-access interface of the database
adapter. It is defined now as part of the session-factory deliverable; the first consumer
arrives with the entities milestone.
"""

from __future__ import annotations

from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.db.engine import get_sessionmaker


async def get_db() -> AsyncIterator[AsyncSession]:
    """Yield a database session per request; always close it.

    Transaction control (commit/rollback) is owned by the calling use case, not here —
    this dependency only manages the session's lifetime.
    """
    sessionmaker = get_sessionmaker()
    async with sessionmaker() as session:
        yield session
