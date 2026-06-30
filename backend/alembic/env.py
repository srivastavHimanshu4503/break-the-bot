"""Alembic environment — async.

Runs migrations against the same PostgreSQL database the application uses, through the
async engine. Two deliberate connections to the rest of the app:

  1. The database URL is taken from the application's settings object (Phase 1) — the
     single source of truth — not from alembic.ini. So Docker vs. local hosts "just work."
  2. `target_metadata` is the application's declarative Base (Phase 3), so future
     `alembic revision --autogenerate` diffs ORM models against the live schema.

No ORM models exist yet (Milestone 0.2 introduces none), so the baseline migration is
empty; this file is the machinery that will run every real migration later.
"""

from __future__ import annotations

import asyncio
import os
import sys
from logging.config import fileConfig

from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config

from alembic import context

# Ensure the backend package root (this file's grandparent: backend/) is importable,
# regardless of the working directory Alembic is invoked from.
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import get_settings  # noqa: E402  (after sys.path setup)
from app.infrastructure.db.base import Base  # noqa: E402

# Import the models package so every model registers on Base.metadata; without this,
# autogenerate would see an empty schema and miss our tables.
import app.infrastructure.db.models  # noqa: E402,F401

# Alembic Config object (reads alembic.ini).
config = context.config

# Inject the application's database URL — single source of truth.
config.set_main_option("sqlalchemy.url", get_settings().database_url)

# Configure Python logging from alembic.ini.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Metadata Alembic compares against for autogenerate (empty for now).
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode (emit SQL without a live connection)."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)
    with context.begin_transaction():
        context.run_migrations()


async def run_migrations_online() -> None:
    """Run migrations in 'online' mode through the async engine."""
    connectable = async_engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,  # migrations are short-lived; no pool needed
    )
    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)
    await connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    asyncio.run(run_migrations_online())
