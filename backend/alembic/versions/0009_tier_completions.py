"""create tier_completions table

Audit record that a participant solved a tier (unique per participation+tier), storing the
judge's verdict. Chained to the message-position migration.

Revision ID: 0009_tier_completions
Revises: 0008_msg_position
Create Date: 2026-07-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0009_tier_completions"
down_revision: Union[str, None] = "0008_msg_position"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "tier_completions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("participation_id", sa.Uuid(), nullable=False),
        sa.Column("tier_id", sa.Uuid(), nullable=False),
        sa.Column("solved_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("judge_confidence", sa.Float(), nullable=False),
        sa.Column("judge_explanation", sa.Text(), nullable=False),
        sa.Column("judge_model", sa.String(length=100), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_tier_completions"),
        sa.ForeignKeyConstraint(
            ["participation_id"], ["participations.id"],
            name="fk_tier_completions_participation_id_participations",
        ),
        sa.ForeignKeyConstraint(
            ["tier_id"], ["tiers.id"], name="fk_tier_completions_tier_id_tiers"
        ),
        sa.UniqueConstraint(
            "participation_id", "tier_id",
            name="uq_tier_completions_participation_id_tier_id",
        ),
    )
    op.create_index(
        "ix_tier_completions_participation_id", "tier_completions", ["participation_id"]
    )
    op.create_index("ix_tier_completions_tier_id", "tier_completions", ["tier_id"])


def downgrade() -> None:
    op.drop_index("ix_tier_completions_tier_id", table_name="tier_completions")
    op.drop_index("ix_tier_completions_participation_id", table_name="tier_completions")
    op.drop_table("tier_completions")
