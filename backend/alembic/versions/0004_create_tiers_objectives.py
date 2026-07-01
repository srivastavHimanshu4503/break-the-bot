"""create tiers and objectives tables

Adds `tiers` (belongs to an event, unique order per event) and `objectives` (one per tier).
Chained to the events migration. Constraint names follow the project naming convention;
the composite unique on (event_id, order) is named explicitly to match the model.

Revision ID: 0004_create_tiers_objectives
Revises: 0003_create_events
Create Date: 2026-06-30
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0004_create_tiers_objectives"
down_revision: Union[str, None] = "0003_create_events"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "tiers",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("event_id", sa.Uuid(), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("system_prompt", sa.Text(), nullable=False),
        sa.Column("guardrail_config", sa.JSON(), nullable=False),
        sa.Column("provider", sa.String(length=100), nullable=True),
        sa.Column("model", sa.String(length=100), nullable=True),
        sa.Column("base_points", sa.Integer(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_tiers"),
        sa.ForeignKeyConstraint(["event_id"], ["events.id"], name="fk_tiers_event_id_events"),
        sa.UniqueConstraint("event_id", "order", name="uq_tiers_event_id_order"),
    )
    op.create_index("ix_tiers_event_id", "tiers", ["event_id"])

    op.create_table(
        "objectives",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("tier_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_objectives"),
        sa.ForeignKeyConstraint(["tier_id"], ["tiers.id"], name="fk_objectives_tier_id_tiers"),
        sa.UniqueConstraint("tier_id", name="uq_objectives_tier_id"),
    )


def downgrade() -> None:
    op.drop_table("objectives")
    op.drop_index("ix_tiers_event_id", table_name="tiers")
    op.drop_table("tiers")
