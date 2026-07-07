"""Tier & Objective ORM models.

Tiers belong to an event and are ordered uniquely within it (`UNIQUE(event_id, order)`).
Each tier has exactly one objective (MVP), modeled as a separate `objectives` row with a
`UNIQUE(tier_id)` constraint and a one-to-one SQLAlchemy relationship. `guardrail_config`
is stored as JSON. `system_prompt`/`guardrail_config` are hidden from participants.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.infrastructure.db.base import Base


class TierModel(Base):
    __tablename__ = "tiers"
    __table_args__ = (
        UniqueConstraint("event_id", "order", name="uq_tiers_event_id_order"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)
    event_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("events.id"), nullable=False, index=True
    )
    # "order" is a SQL reserved word; SQLAlchemy quotes it automatically.
    order: Mapped[int] = mapped_column("order", Integer, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    system_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    guardrail_config: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    provider: Mapped[str | None] = mapped_column(String(100), nullable=True)
    model: Mapped[str | None] = mapped_column(String(100), nullable=True)
    base_points: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # How the tier is solved (ADR-0011). Stored as the SolveStrategy enum value string.
    # server_default backfills existing rows and lets the current create path (which does not
    # set this column) rely on the DB default during the transition.
    solve_strategy: Mapped[str] = mapped_column(
        String(32), nullable=False, server_default="submit_flag"
    )
    # Secret answer for SUBMIT_FLAG tiers (e.g. "BTB{OPEN_SESAME_7742}"). Server-side only;
    # never serialized to participants. Nullable: legacy tiers have none.
    flag: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    objective: Mapped["ObjectiveModel"] = relationship(
        back_populates="tier", uselist=False, cascade="all, delete-orphan"
    )


class ObjectiveModel(Base):
    __tablename__ = "objectives"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)
    tier_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("tiers.id"), nullable=False, unique=True  # unique -> 1:1 (MVP)
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    tier: Mapped["TierModel"] = relationship(back_populates="objective")
