"""Chat repository port.

Persistence operations for conversations and their messages, expressed in domain terms.
Conversation is the aggregate root; messages are added and listed through it (one
repository, not two). Implemented by a SQLAlchemy adapter in infrastructure; consumed by the
chat use case in a later phase.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

from app.domain.entities.conversation import Conversation
from app.domain.entities.message import Message
from app.domain.value_objects.message_role import MessageRole


@dataclass(frozen=True)
class MessageEntry:
    """A message turn with its deterministic sequence position."""
    message: Message
    position: int


@dataclass(frozen=True)
class ConversationHistory:
    """Domain snapshot of a conversation and its ordered messages."""
    conversation: Conversation
    entries: list[MessageEntry]


class ConversationRepository(Protocol):
    async def get_by_participation_and_tier(
        self, participation_id: UUID, tier_id: UUID
    ) -> Conversation | None: ...

    async def get_history(
        self, participation_id: UUID, tier_id: UUID
    ) -> ConversationHistory | None:
        """Return the conversation snapshot and its ordered message entries, or None."""
        ...

    async def create(self, *, participation_id: UUID, tier_id: UUID) -> Conversation:
        """Create a new (empty) conversation for a participant's tier attempt."""
        ...

    async def add_message(
        self, *, conversation_id: UUID, role: MessageRole, content: str
    ) -> Message: ...

    async def list_messages(self, conversation_id: UUID) -> list[Message]:
        """Return the conversation's messages ordered oldest-first."""
        ...

    async def delete_for_event(self, event_id: UUID) -> None:
        """Delete all conversations (and their messages) belonging to the event's
        participations. Messages are removed before conversations (FK order)."""
        ...

    async def delete_for_tier(self, tier_id: UUID) -> None:
        """Delete all conversations (and their messages) for a specific tier."""
        ...
