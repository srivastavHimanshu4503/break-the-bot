"""Participation ORM model — the `participations` table.

A user's enrollment in an event (unique per user+event) plus their progression as a single
`current_unlocked_tier` integer (starts at 1). FKs to users and events.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.base import Base


class ParticipationModel(Base):
    __tablename__ = "participations"
    __table_args__ = (
        UniqueConstraint("user_id", "event_id", name="uq_participations_user_id_event_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("users.id"), nullable=False, index=True
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("events.id"), nullable=False, index=True
    )
    current_unlocked_tier: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    enrolled_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
