"""Message domain entity.

One turn in a conversation. Retained durably (ADR-0005) for audit and replay. The tier's
system prompt is NOT stored as a message — it is server-side tier config assembled at
send-time; persisted messages are the user/assistant turns.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from app.domain.value_objects.message_role import MessageRole


@dataclass
class Message:
    id: UUID
    conversation_id: UUID
    role: MessageRole
    content: str
    created_at: datetime | None = None
