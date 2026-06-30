"""SQLAlchemy declarative base.

`Base` is the single declarative base every ORM model will inherit from. It owns the
shared `MetaData` that Alembic compares against when generating migrations
(`target_metadata`). No models are defined in this milestone — Milestone 0.2 introduces
no tables. This class exists now as the metadata anchor that future model milestones and
the Alembic environment (Phase 4) will import.
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Declarative base for all ORM models; holds the shared metadata."""

    pass
