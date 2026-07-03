"""add position column to messages for deterministic ordering

Multi-turn history must be replayed in insertion order (ADR-0002). Timestamp precision is
not a reliable sort key (coarse on some engines; random UUID tiebreak), so each message gets
a 0-based `position` within its conversation, unique per conversation. Chained to the chat
tables migration.

Revision ID: 0008_msg_position
Revises: 0007_create_chat
Create Date: 2026-07-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0008_msg_position"
down_revision: Union[str, None] = "0007_create_chat"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # server_default="0" lets the NOT NULL column be added safely even if rows exist;
    # the application always assigns position explicitly on insert.
    op.add_column(
        "messages",
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
    )
    op.create_unique_constraint(
        "uq_messages_conversation_id_position", "messages", ["conversation_id", "position"]
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_messages_conversation_id_position", "messages", type_="unique"
    )
    op.drop_column("messages", "position")
