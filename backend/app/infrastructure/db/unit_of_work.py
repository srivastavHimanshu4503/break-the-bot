"""SQLAlchemy implementation of the UnitOfWork port.

A thin adapter over the request-scoped AsyncSession. Because every `Depends(get_db)` is
cached per request, the repository and this unit of work share the same session — so a
repository's staged changes are committed by this object's `commit()`.
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession


class SqlAlchemyUnitOfWork:
    """Transaction boundary backed by a SQLAlchemy AsyncSession."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def commit(self) -> None:
        await self._session.commit()

    async def rollback(self) -> None:
        await self._session.rollback()
