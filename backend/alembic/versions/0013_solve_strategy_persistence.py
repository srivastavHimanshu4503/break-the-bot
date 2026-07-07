"""solve-strategy persistence: tiers.solve_strategy + tiers.flag; nullable judge columns

Phase 2 of the CTF solve redesign (ADR-0011). One logical persistence change, one migration:

- Add `tiers.solve_strategy` (NOT NULL, server_default 'submit_flag'). The server default
  backfills every existing row in the same statement and lets the current tier-create path —
  which does not set this column yet — rely on the DB default during the transition. Stored as
  the SolveStrategy enum value string (consistent with how other enums are persisted).
- Add `tiers.flag` (nullable). Legacy (judge-era) tiers have no flag, so existing rows get
  NULL. Requiring a flag for SUBMIT_FLAG tiers is an application-layer rule enforced later.
- Relax the three `tier_completions` judge columns to nullable. `ALTER COLUMN DROP NOT NULL`
  is a metadata-only change on Postgres: no table rewrite, no rows touched, so every historical
  judge verdict is preserved. Non-judge solves (SUBMIT_FLAG via CompleteTier, later phases)
  will leave these NULL.

Backward compatible and additive: existing events and tiers keep working, and pre-Phase-4
code that inserts a tier without the new columns still succeeds (DB supplies the default/NULL).

Downgrade caveat: re-adding NOT NULL to the judge columns is safe only while no NULL-verdict
rows exist. Once later phases record flag-based completions (NULL judge fields), downgrading
past this revision would fail until those rows are backfilled with sentinel values.

Revision ID: 0013_solve_strategy_persistence
Revises: 0012_unique_display_name
Create Date: 2026-07-07
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0013_solve_strategy_persistence"
down_revision: Union[str, None] = "0012_unique_display_name"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # tiers: new solve-strategy columns (additive; existing rows backfilled by server_default).
    op.add_column(
        "tiers",
        sa.Column(
            "solve_strategy",
            sa.String(length=32),
            nullable=False,
            server_default="submit_flag",
        ),
    )
    op.add_column("tiers", sa.Column("flag", sa.String(length=255), nullable=True))

    # tier_completions: relax the judge verdict columns to nullable (metadata-only; no data
    # is read or rewritten, so historical verdicts are preserved).
    op.alter_column(
        "tier_completions", "judge_confidence", existing_type=sa.Float(), nullable=True
    )
    op.alter_column(
        "tier_completions", "judge_explanation", existing_type=sa.Text(), nullable=True
    )
    op.alter_column(
        "tier_completions", "judge_model", existing_type=sa.String(length=100), nullable=True
    )


def downgrade() -> None:
    # Re-assert NOT NULL on the judge columns. Safe only if no NULL-verdict rows exist; if later
    # phases have recorded flag-based completions, backfill sentinel values before downgrading.
    op.alter_column(
        "tier_completions", "judge_model", existing_type=sa.String(length=100), nullable=False
    )
    op.alter_column(
        "tier_completions", "judge_explanation", existing_type=sa.Text(), nullable=False
    )
    op.alter_column(
        "tier_completions", "judge_confidence", existing_type=sa.Float(), nullable=False
    )

    op.drop_column("tiers", "flag")
    op.drop_column("tiers", "solve_strategy")
