"""Read models for admins reviewing player conversations.

Projections only: they are built by a read repository and never written back. Unlike the
player-facing views, they include what the guardrails withheld (ADR-0016), because admins
use them to tune tiers.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from app.domain.value_objects.guardrail import GuardrailReason
from app.domain.value_objects.message_role import MessageRole


@dataclass(frozen=True)
class ConversationSummary:
    """One conversation in an event, with enough to pick it from a list."""

    conversation_id: UUID
    tier_id: UUID
    tier_order: int
    tier_name: str
    user_id: UUID
    username: str
    display_name: str
    started_at: datetime
    last_message_at: datetime | None
    archived: bool
    prompt_count: int
    blocked_count: int
    # The player solved this tier (in any of its conversations).
    solved: bool


@dataclass(frozen=True)
class ReviewedMessage:
    id: UUID
    position: int
    role: MessageRole
    content: str
    created_at: datetime
    guardrail: GuardrailReason | None
    withheld_content: str | None


@dataclass(frozen=True)
class ConversationTranscript:
    summary: ConversationSummary
    messages: list[ReviewedMessage]
