"""Integration tests for the Alembic migration chain.

Migrations run as a discrete step in production (the `migrate` service), so they must be
correct in both directions. These tests run against a separate scratch database in the same
container, so they never disturb the schema the API tests use. Inspection SQL runs through
`psql` inside the container, so no extra Python database driver is needed.
"""

from __future__ import annotations

from collections.abc import Iterator

import pytest
from alembic import command
from alembic.script import ScriptDirectory
from testcontainers.community.postgres import PostgresContainer

import app.infrastructure.db.models  # noqa: F401  (registers every table on Base.metadata)
from app.infrastructure.db.base import Base

from .support import alembic_config, point_settings_at

SCRATCH_DB = "migration_check"

# Derived from the ORM models, so a model whose table no migration creates fails here.
EXPECTED_TABLES = {table.name for table in Base.metadata.sorted_tables}


def _psql(container: PostgresContainer, database: str, sql: str) -> list[str]:
    exit_code, output = container.exec(
        ["psql", "-U", container.username, "-d", database, "-At", "-c", sql]
    )
    text = output.decode(errors="replace")
    assert exit_code == 0, text
    return [line for line in text.splitlines() if line]


def _tables(container: PostgresContainer) -> set[str]:
    return set(
        _psql(
            container,
            SCRATCH_DB,
            "SELECT tablename FROM pg_tables WHERE schemaname = 'public'",
        )
    )


def _current_revision(container: PostgresContainer) -> str | None:
    rows = _psql(container, SCRATCH_DB, "SELECT version_num FROM alembic_version")
    return rows[0] if rows else None


def _head() -> str:
    return ScriptDirectory.from_config(alembic_config()).get_current_head()


@pytest.fixture
def scratch_database(postgres_container: PostgresContainer, database_url: str) -> Iterator[None]:
    """Create an empty database, point settings at it, and restore afterwards."""
    admin_db = postgres_container.dbname
    _psql(postgres_container, admin_db, f"DROP DATABASE IF EXISTS {SCRATCH_DB}")
    _psql(postgres_container, admin_db, f"CREATE DATABASE {SCRATCH_DB}")
    point_settings_at(database_url.rsplit("/", 1)[0] + f"/{SCRATCH_DB}")
    try:
        yield
    finally:
        point_settings_at(database_url)
        _psql(postgres_container, admin_db, f"DROP DATABASE IF EXISTS {SCRATCH_DB}")


def test_migration_chain_has_a_single_head() -> None:
    heads = ScriptDirectory.from_config(alembic_config()).get_heads()
    assert len(heads) == 1, f"expected one head, found {heads}"


def test_upgrade_creates_every_table(
    postgres_container: PostgresContainer, scratch_database: None
) -> None:
    command.upgrade(alembic_config(), "head")

    assert _current_revision(postgres_container) == _head()
    assert EXPECTED_TABLES | {"alembic_version"} <= _tables(postgres_container)


def test_downgrade_one_step_then_upgrade_returns_to_head(
    postgres_container: PostgresContainer, scratch_database: None
) -> None:
    cfg = alembic_config()

    command.upgrade(cfg, "head")
    command.downgrade(cfg, "-1")
    assert _current_revision(postgres_container) != _head()
    command.upgrade(cfg, "head")

    assert _current_revision(postgres_container) == _head()


def test_full_downgrade_to_base_then_upgrade_to_head(
    postgres_container: PostgresContainer, scratch_database: None
) -> None:
    """Every migration's downgrade() runs cleanly, and the chain rebuilds from nothing."""
    cfg = alembic_config()

    command.upgrade(cfg, "head")
    command.downgrade(cfg, "base")
    assert _tables(postgres_container) & EXPECTED_TABLES == set()
    assert _current_revision(postgres_container) is None

    command.upgrade(cfg, "head")
    assert EXPECTED_TABLES <= _tables(postgres_container)
    assert _current_revision(postgres_container) == _head()


def _message_columns(container: PostgresContainer) -> set[str]:
    return set(
        _psql(
            container,
            SCRATCH_DB,
            "SELECT column_name FROM information_schema.columns WHERE table_name = 'messages'",
        )
    )


def test_message_guardrail_columns_upgrade_and_downgrade(
    postgres_container: PostgresContainer, scratch_database: None
) -> None:
    """0020 adds the guardrail columns (ADR-0016); its downgrade removes them."""
    cfg = alembic_config()
    guardrail_columns = {"guardrail", "withheld_content"}

    command.upgrade(cfg, "0020_message_guardrails")
    assert guardrail_columns <= _message_columns(postgres_container)

    command.downgrade(cfg, "0019_conversation_archive")
    assert _message_columns(postgres_container) & guardrail_columns == set()
    command.upgrade(cfg, "head")
