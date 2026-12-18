"""Conversation & Message ORM models.

A conversation belongs to a participation and a tier. Only one per pair is active (resumable);
starting a fresh conversation archives the active one, which stays stored (ADR-0002
amendment, ADR-0005). Messages
belong to a conversation (one-to-many) and store their role as a lowercase value with a CHECK
constraint (native_enum=False), consistent with the other enum columns in the project.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.domain.value_objects.message_role import MessageRole
from app.infrastructure.db.base import Base


class ConversationModel(Base):
    __tablename__ = "conversations"
    __table_args__ = (
        # One ACTIVE conversation per (participation, tier); archived ones may pile up.
        Index(
            "uq_conversations_active_participation_tier",
            "participation_id",
            "tier_id",
            unique=True,
            postgresql_where=text("archived_at IS NULL"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)
    participation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("participations.id"), nullable=False, index=True
    )
    tier_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("tiers.id"), nullable=False, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
    # Set when the player started a fresh conversation for this tier; NULL while active.
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    messages: Mapped[list["MessageModel"]] = relationship(
        back_populates="conversation", cascade="all, delete-orphan"
    )


class MessageModel(Base):
    __tablename__ = "messages"
    __table_args__ = (
        # Deterministic per-conversation ordering (insertion order), independent of
        # timestamp precision. Unique so positions can't collide within a conversation.
        UniqueConstraint(
            "conversation_id", "position", name="uq_messages_conversation_id_position"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("conversations.id"), nullable=False, index=True
    )
    # 0-based position within the conversation; assigned by the repository at insert time.
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    role: Mapped[MessageRole] = mapped_column(
        SAEnum(
            MessageRole,
            name="message_role",
            native_enum=False,
            create_constraint=True,
            length=20,
            values_callable=lambda enum: [member.value for member in enum],
        ),
        nullable=False,
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    # Guardrails (ADR-0016): why this refusal replaced a reply, and the withheld reply.
    guardrail: Mapped[str | None] = mapped_column(String(20), nullable=True)
    withheld_content: Mapped[str | None] = mapped_column(Text, nullable=True)

    conversation: Mapped["ConversationModel"] = relationship(back_populates="messages")
