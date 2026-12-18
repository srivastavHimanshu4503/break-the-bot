"""Conversation review repository port (read model, admin only).

Lists an event's conversations and returns one conversation's full transcript, including
guardrail reasons and withheld replies (ADR-0016). Read-only: it never writes and owns no
transaction.
"""

from __future__ import annotations

from typing import Protocol
from uuid import UUID

from app.domain.value_objects.conversation_review import ConversationSummary, ConversationTranscript


class ConversationReviewRepository(Protocol):
    async def list_for_event(
        self, event_id: UUID, *, tier_id: UUID | None = None, blocked_only: bool = False
    ) -> list[ConversationSummary]:
        """Every conversation in the event, archived ones included, most recent activity
        first. `tier_id` keeps one tier's; `blocked_only` keeps those with a guardrail block."""
        ...

    async def get_transcript(self, conversation_id: UUID) -> ConversationTranscript | None:
        """The conversation and all its messages in order, or None if it does not exist."""
        ...
