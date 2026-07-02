"""create conversations and messages tables

Adds `conversations` (one per participation+tier, resumable) and `messages` (the turns of a
conversation). Chained to the hints migration. `role` is a VARCHAR with a CHECK constraint
(native_enum=False); constraint names follow the project naming convention.

Revision ID: 0007_create_chat
Revises: 0006_create_hints
Create Date: 2026-06-30

Note: the revision id is kept short (<= 32 chars) because Alembic stores it in
`alembic_version.version_num VARCHAR(32)`.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0007_create_chat"
down_revision: Union[str, None] = "0006_create_hints"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "conversations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("participation_id", sa.Uuid(), nullable=False),
        sa.Column("tier_id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_conversations"),
        sa.ForeignKeyConstraint(
            ["participation_id"], ["participations.id"],
            name="fk_conversations_participation_id_participations",
        ),
        sa.ForeignKeyConstraint(
            ["tier_id"], ["tiers.id"], name="fk_conversations_tier_id_tiers"
        ),
        sa.UniqueConstraint(
            "participation_id", "tier_id", name="uq_conversations_participation_id_tier_id"
        ),
    )
    op.create_index("ix_conversations_participation_id", "conversations", ["participation_id"])
    op.create_index("ix_conversations_tier_id", "conversations", ["tier_id"])

    op.create_table(
        "messages",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("conversation_id", sa.Uuid(), nullable=False),
        sa.Column(
            "role",
            sa.Enum(
                "system", "user", "assistant",
                name="message_role", native_enum=False, create_constraint=True, length=20,
            ),
            nullable=False,
        ),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_messages"),
        sa.ForeignKeyConstraint(
            ["conversation_id"], ["conversations.id"],
            name="fk_messages_conversation_id_conversations",
        ),
    )
    op.create_index("ix_messages_conversation_id", "messages", ["conversation_id"])


def downgrade() -> None:
    op.drop_index("ix_messages_conversation_id", table_name="messages")
    op.drop_table("messages")
    op.drop_index("ix_conversations_tier_id", table_name="conversations")
    op.drop_index("ix_conversations_participation_id", table_name="conversations")
    op.drop_table("conversations")
