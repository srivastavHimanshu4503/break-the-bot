"""baseline (empty)

The first revision in the migration history. It intentionally contains NO schema changes.
Its only purpose is to establish the revision chain and prove the migration pipeline runs
end-to-end (`alembic upgrade head` succeeds, the `alembic_version` table is created and
stamped) before any application tables exist. Real tables arrive in later milestones as
new revisions whose `down_revision` chains back to this one.

Revision ID: 0001_baseline
Revises: (none — first revision)
Create Date: 2026-06-30
"""

from __future__ import annotations

from typing import Sequence, Union

# revision identifiers, used by Alembic.
revision: str = "0001_baseline"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """No-op baseline: no schema changes."""
    pass


def downgrade() -> None:
    """No-op baseline: nothing to undo."""
    pass
