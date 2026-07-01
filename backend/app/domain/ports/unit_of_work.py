"""Unit of Work port.

Represents the transaction boundary as a domain abstraction so use cases can decide WHEN
to commit without importing SQLAlchemy. The concrete implementation (infrastructure) wraps
the request's database session.

Repositories stage changes on the session; the use case commits the unit of work once the
operation is complete, so a multi-step operation is atomic.
"""

from __future__ import annotations

from typing import Protocol


class UnitOfWork(Protocol):
    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...
