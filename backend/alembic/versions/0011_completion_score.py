"""add frozen score columns to tier_completions

Milestone 0.6 (Phase 2) persists the score frozen at solve time on the tier-completion audit
record (ADR-0004, ADR-0008): the tier's base points, the total hint penalty applied, and the
final awarded points. The value is a snapshot, immune to later tier/hint config changes.

Compatible with a non-clean database: the columns are added NOT NULL with a temporary
server_default of 0 so any pre-existing rows backfill safely, then the default is dropped so
new inserts must supply real values (the application computes them). tier_completions did not
carry scores before this milestone, so backfilled zeros carry no lost information.

Revision ID: 0011_completion_score
Revises: 0010_drop_must_change_pw
Create Date: 2026-07-05
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0011_completion_score"
down_revision: Union[str, None] = "0010_drop_must_change_pw"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add NOT NULL with a temporary server_default so existing rows backfill, then drop it.
    for column in ("base_points", "penalty_points", "awarded_points"):
        op.add_column(
            "tier_completions",
            sa.Column(column, sa.Integer(), nullable=False, server_default="0"),
        )
        op.alter_column("tier_completions", column, server_default=None)


def downgrade() -> None:
    op.drop_column("tier_completions", "awarded_points")
    op.drop_column("tier_completions", "penalty_points")
    op.drop_column("tier_completions", "base_points")
