"""achievement badges: the participant_badges table (ADR-0015)

One row per badge a player earned in an event, unique per (participation, code). Deleting a
participation deletes its badges; deleting the tier that earned one keeps the badge and
clears its tier. Additive: existing data is unchanged and earlier solves earn no badges.

Revision ID: 0018_participant_badges
Revises: 0017_event_experience_and_assets
Create Date: 2026-12-16
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0018_participant_badges"
down_revision: Union[str, None] = "0017_event_experience_and_assets"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Frozen at the time of this migration (a later badge needs a new migration).
BADGE_CODES = ("first_break", "clean_break", "few_words", "quick_break", "first_blood", "bot_breaker")


def upgrade() -> None:
    op.create_table(
        "participant_badges",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "participation_id",
            sa.Uuid(),
            sa.ForeignKey("participations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("code", sa.String(32), nullable=False),
        sa.Column("tier_id", sa.Uuid(), sa.ForeignKey("tiers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("awarded_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("participation_id", "code", name="uq_participant_badges_participation_code"),
        sa.CheckConstraint(
            "code IN (" + ", ".join(f"'{c}'" for c in BADGE_CODES) + ")",
            name="ck_participant_badges_code",
        ),
    )
    op.create_index(
        "ix_participant_badges_participation_id", "participant_badges", ["participation_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_participant_badges_participation_id", table_name="participant_badges")
    op.drop_table("participant_badges")
