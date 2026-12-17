"""ParticipantBadge ORM model: the `participant_badges` table (ADR-0015).

One row per badge a player earned in an event, unique per (participation, code). Deleting the
participation deletes its badges; deleting the tier that earned one keeps it with no tier.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.domain.value_objects.badge import BadgeCode
from app.infrastructure.db.base import Base

BADGE_CODES_SQL = ", ".join(f"'{code.value}'" for code in BadgeCode)


class ParticipantBadgeModel(Base):
    __tablename__ = "participant_badges"
    __table_args__ = (
        UniqueConstraint("participation_id", "code", name="uq_participant_badges_participation_code"),
        CheckConstraint(f"code IN ({BADGE_CODES_SQL})", name="ck_participant_badges_code"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)
    participation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("participations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    code: Mapped[str] = mapped_column(String(32), nullable=False)
    tier_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(), ForeignKey("tiers.id", ondelete="SET NULL"), nullable=True
    )
    awarded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
