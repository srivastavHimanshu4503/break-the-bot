"""create hints and hint_reveals tables

Adds `hints` (belong to a tier, unique order per tier) and `hint_reveals` (records a
participation revealing a hint, unique per participation+hint). Chained to participations.

Revision ID: 0006_create_hints
Revises: 0005_create_participations
Create Date: 2026-06-30
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0006_create_hints"
down_revision: Union[str, None] = "0005_create_participations"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "hints",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("tier_id", sa.Uuid(), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("penalty_points", sa.Integer(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_hints"),
        sa.ForeignKeyConstraint(["tier_id"], ["tiers.id"], name="fk_hints_tier_id_tiers"),
        sa.UniqueConstraint("tier_id", "order", name="uq_hints_tier_id_order"),
    )
    op.create_index("ix_hints_tier_id", "hints", ["tier_id"])

    op.create_table(
        "hint_reveals",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("participation_id", sa.Uuid(), nullable=False),
        sa.Column("hint_id", sa.Uuid(), nullable=False),
        sa.Column(
            "revealed_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_hint_reveals"),
        sa.ForeignKeyConstraint(
            ["participation_id"], ["participations.id"],
            name="fk_hint_reveals_participation_id_participations",
        ),
        sa.ForeignKeyConstraint(
            ["hint_id"], ["hints.id"], name="fk_hint_reveals_hint_id_hints"
        ),
        sa.UniqueConstraint(
            "participation_id", "hint_id", name="uq_hint_reveals_participation_id_hint_id"
        ),
    )
    op.create_index("ix_hint_reveals_participation_id", "hint_reveals", ["participation_id"])
    op.create_index("ix_hint_reveals_hint_id", "hint_reveals", ["hint_id"])


def downgrade() -> None:
    op.drop_index("ix_hint_reveals_hint_id", table_name="hint_reveals")
    op.drop_index("ix_hint_reveals_participation_id", table_name="hint_reveals")
    op.drop_table("hint_reveals")
    op.drop_index("ix_hints_tier_id", table_name="hints")
    op.drop_table("hints")
