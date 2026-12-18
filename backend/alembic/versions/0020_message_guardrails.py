"""per-tier guardrails: messages.guardrail and messages.withheld_content (ADR-0016)

`guardrail` records why the guardrails wrote a refusal in place of a reply (input_length,
input_phrase, output_flag, output_phrase); `withheld_content` keeps the model's real reply when
the output was withheld. Both are NULL for every existing message. Additive.

Revision ID: 0020_message_guardrails
Revises: 0019_conversation_archive
Create Date: 2026-12-17
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0020_message_guardrails"
down_revision: Union[str, None] = "0019_conversation_archive"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("messages", sa.Column("guardrail", sa.String(20), nullable=True))
    op.add_column("messages", sa.Column("withheld_content", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("messages", "withheld_content")
    op.drop_column("messages", "guardrail")
