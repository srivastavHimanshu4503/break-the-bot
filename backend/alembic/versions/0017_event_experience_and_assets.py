"""per-event experience packs: events.experience and the assets table (ADR-0014)

Adds a nullable JSONB `experience` column to `events` (base pack id plus overrides; NULL
means the default pack) and an `assets` table holding uploaded images keyed by the SHA-256
of their bytes. Additive and backward compatible: existing events get NULL and look exactly
as before.

Revision ID: 0017_event_experience_and_assets
Revises: 0016_event_story
Create Date: 2026-12-16
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0017_event_experience_and_assets"
down_revision: Union[str, None] = "0016_event_story"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("events", sa.Column("experience", postgresql.JSONB(), nullable=True))
    op.create_table(
        "assets",
        sa.Column("id", sa.CHAR(64), primary_key=True),
        sa.Column("content_type", sa.String(20), nullable=False),
        sa.Column("size", sa.Integer(), nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint(
            "content_type IN ('image/png', 'image/jpeg', 'image/webp')",
            name="ck_assets_content_type",
        ),
        sa.CheckConstraint("size > 0", name="ck_assets_size_positive"),
    )


def downgrade() -> None:
    op.drop_table("assets")
    op.drop_column("events", "experience")
