"""Hint & HintReveal ORM models.

`hints` belong to a tier and are ordered uniquely within it. `hint_reveals` records that a
participation revealed a particular hint, unique per (participation, hint) — which makes
revealing idempotent at the database level.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, Text, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.base import Base


class HintModel(Base):
    __tablename__ = "hints"
    __table_args__ = (
        UniqueConstraint("tier_id", "order", name="uq_hints_tier_id_order"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)
    tier_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("tiers.id"), nullable=False, index=True
    )
    order: Mapped[int] = mapped_column("order", Integer, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    penalty_points: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class HintRevealModel(Base):
    __tablename__ = "hint_reveals"
    __table_args__ = (
        UniqueConstraint(
            "participation_id", "hint_id", name="uq_hint_reveals_participation_id_hint_id"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)
    participation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("participations.id"), nullable=False, index=True
    )
    hint_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("hints.id"), nullable=False, index=True
    )
    revealed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
