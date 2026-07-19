"""add optional mission-briefing story to events

Adds a nullable `story` (TEXT) column to `events`. It holds an optional plain-text mission
briefing shown to participants before gameplay. Additive and backward compatible: existing
events get `NULL` and behave exactly as before (no briefing).

Revision ID: 0016_event_story
Revises: 0015_create_otp
Create Date: 2026-07-19
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0016_event_story"
down_revision: Union[str, None] = "0015_create_otp"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("events", sa.Column("story", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("events", "story")
