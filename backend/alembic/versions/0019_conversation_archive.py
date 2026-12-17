"""fresh conversations per tier: conversations.archived_at (ADR-0002 amendment)

A player can start a fresh conversation with a tier. The active one is archived (kept for
audit, ADR-0005) and the next message starts a new one. The unique (participation, tier)
constraint becomes a partial unique index over active conversations only.

Existing conversations become the active ones (archived_at NULL), so nothing changes for them.

Downgrade restores one conversation per (participation, tier) by DELETING archived
conversations and their messages; it cannot keep them under the old constraint.

Revision ID: 0019_conversation_archive
Revises: 0018_participant_badges
Create Date: 2026-12-16
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0019_conversation_archive"
down_revision: Union[str, None] = "0018_participant_badges"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("conversations", sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True))
    op.drop_constraint("uq_conversations_participation_id_tier_id", "conversations", type_="unique")
    op.create_index(
        "uq_conversations_active_participation_tier",
        "conversations",
        ["participation_id", "tier_id"],
        unique=True,
        postgresql_where=sa.text("archived_at IS NULL"),
    )


def downgrade() -> None:
    op.execute(
        "DELETE FROM messages WHERE conversation_id IN "
        "(SELECT id FROM conversations WHERE archived_at IS NOT NULL)"
    )
    op.execute("DELETE FROM conversations WHERE archived_at IS NOT NULL")
    op.drop_index("uq_conversations_active_participation_tier", table_name="conversations")
    op.create_unique_constraint(
        "uq_conversations_participation_id_tier_id", "conversations", ["participation_id", "tier_id"]
    )
    op.drop_column("conversations", "archived_at")
