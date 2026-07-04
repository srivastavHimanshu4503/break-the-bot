"""drop users.must_change_password

The one-day-event specification removes participant password management: credentials are
admin-generated and valid for the whole event, participants cannot change their password,
and there is no forced first-login change. The must_change_password flag is therefore no
longer needed and is dropped. The flag value carries no information worth preserving.

Revision ID: 0010_drop_must_change_pw
Revises: 0009_tier_completions
Create Date: 2026-07-05
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0010_drop_must_change_pw"
down_revision: Union[str, None] = "0009_tier_completions"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_column("users", "must_change_password")


def downgrade() -> None:
    # Re-add with a server default so the NOT NULL column can be added to a populated table.
    op.add_column(
        "users",
        sa.Column(
            "must_change_password",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.alter_column("users", "must_change_password", server_default=None)
