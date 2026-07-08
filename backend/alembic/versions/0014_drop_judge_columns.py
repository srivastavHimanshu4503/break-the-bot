"""drop the obsolete judge verdict columns from tier_completions

Judge-removal phase (ADR-0011): the LLM judge subsystem is decommissioned and deterministic
flag submission (SubmitFlag -> CompleteTier) is the only completion mechanism. The judge
verdict columns are no longer written or read, so they are dropped entirely.

The meaningful audit is retained: `solved_at` and the frozen score (`base_points`,
`penalty_points`, `awarded_points`) plus the UNIQUE(participation_id, tier_id) record are
untouched, so scores, history, and the leaderboard are unaffected.

Downgrade re-creates the columns as nullable. Historical verdict values cannot be restored
(the data is discarded on upgrade), so this is a lossy downgrade by design.

Revision ID: 0014_drop_judge_columns
Revises: 0013_solve_strategy_persistence
Create Date: 2026-07-07
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0014_drop_judge_columns"
down_revision: Union[str, None] = "0013_solve_strategy_persistence"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_column("tier_completions", "judge_model")
    op.drop_column("tier_completions", "judge_explanation")
    op.drop_column("tier_completions", "judge_confidence")


def downgrade() -> None:
    # Re-create as nullable; prior verdict values are not recoverable (discarded on upgrade).
    op.add_column(
        "tier_completions", sa.Column("judge_confidence", sa.Float(), nullable=True)
    )
    op.add_column(
        "tier_completions", sa.Column("judge_explanation", sa.Text(), nullable=True)
    )
    op.add_column(
        "tier_completions", sa.Column("judge_model", sa.String(length=100), nullable=True)
    )
