"""Event ORM model — the `events` table.

Persistence mapping of the Event domain entity. `status` is stored as its lowercase value
with a CHECK constraint (native_enum=False), consistent with how the user role/status enums
are stored. `starts_at`/`ends_at` are nullable and informational (not enforced).
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum as SAEnum, String, Text, Uuid, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.domain.value_objects.event_status import EventStatus
from app.infrastructure.db.base import Base


class EventModel(Base):
    __tablename__ = "events"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[EventStatus] = mapped_column(
        SAEnum(
            EventStatus,
            name="event_status",
            native_enum=False,
            create_constraint=True,
            length=10,
            values_callable=lambda enum: [member.value for member in enum],
        ),
        nullable=False,
        default=EventStatus.DRAFT,
    )
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Optional plain-text mission briefing shown before gameplay; NULL for events without one.
    story: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Experience document (ADR-0014): base pack id + overrides; NULL = the default pack.
    experience: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
