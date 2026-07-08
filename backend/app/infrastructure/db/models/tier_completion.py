"""TierCompletion ORM model — the `tier_completions` table.

An audit record of a solved tier, unique per (participation, tier). Stores when it was solved
and the score frozen at solve time (base points, total hint penalty applied, and the final
awarded points — ADR-0008).
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.base import Base


class TierCompletionModel(Base):
    __tablename__ = "tier_completions"
    __table_args__ = (
        UniqueConstraint(
            "participation_id", "tier_id", name="uq_tier_completions_participation_id_tier_id"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)
    participation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("participations.id"), nullable=False, index=True
    )
    tier_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("tiers.id"), nullable=False, index=True
    )
    solved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # Score frozen at solve time (ADR-0008): snapshots, immune to later config/hint edits.
    base_points: Mapped[int] = mapped_column(Integer, nullable=False)
    penalty_points: Mapped[int] = mapped_column(Integer, nullable=False)
    awarded_points: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
