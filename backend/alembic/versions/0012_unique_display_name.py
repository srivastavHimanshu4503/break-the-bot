"""enforce case-insensitive unique display names

Issue #1: display names must be unique, case-insensitively. We create a UNIQUE INDEX on
`lower(display_name)` — this both enforces the rule going forward and is the authoritative
guard against concurrent duplicate writes (two racing requests can pass an application
pre-check, but the second commit hits this index).

Fail-fast on non-clean data: if the table already contains case-insensitive duplicate display
names, `CREATE UNIQUE INDEX` fails and the migration aborts. This is intentional — we prefer
explicit manual data correction over silently renaming/suffixing anyone's display name.

Note: the index is an expression index (`lower(display_name)`), which Alembic autogenerate
cannot reliably diff, so it is declared here (in the hand-authored migration) rather than on
the ORM model. This migration is the source of truth for it.

Revision ID: 0012_unique_display_name
Revises: 0011_completion_score
Create Date: 2026-07-06
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0012_unique_display_name"
down_revision: Union[str, None] = "0011_completion_score"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_INDEX_NAME = "uq_users_display_name_lower"


def upgrade() -> None:
    # Fails fast if case-insensitive duplicate display names already exist (no data mutation).
    op.create_index(
        _INDEX_NAME,
        "users",
        [sa.text("lower(display_name)")],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index(_INDEX_NAME, table_name="users")
