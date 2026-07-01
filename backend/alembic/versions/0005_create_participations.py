"""create participations table

A user's enrollment in an event (unique per user+event) with progression
(current_unlocked_tier). Chained to the tiers/objectives migration.

Revision ID: 0005_create_participations
Revises: 0004_create_tiers_objectives
Create Date: 2026-06-30
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0005_create_participations"
down_revision: Union[str, None] = "0004_create_tiers_objectives"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "participations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("event_id", sa.Uuid(), nullable=False),
        sa.Column("current_unlocked_tier", sa.Integer(), nullable=False),
        sa.Column(
            "enrolled_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_participations"),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_participations_user_id_users"
        ),
        sa.ForeignKeyConstraint(
            ["event_id"], ["events.id"], name="fk_participations_event_id_events"
        ),
        sa.UniqueConstraint(
            "user_id", "event_id", name="uq_participations_user_id_event_id"
        ),
    )
    op.create_index("ix_participations_user_id", "participations", ["user_id"])
    op.create_index("ix_participations_event_id", "participations", ["event_id"])


def downgrade() -> None:
    op.drop_index("ix_participations_event_id", table_name="participations")
    op.drop_index("ix_participations_user_id", table_name="participations")
    op.drop_table("participations")
