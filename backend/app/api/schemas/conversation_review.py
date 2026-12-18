"""Admin conversation review schemas.

Admin-only. These include the guardrail reason and the withheld reply (ADR-0016), which the
player-facing schemas never carry.
"""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.domain.value_objects.conversation_review import (
    ConversationSummary,
    ConversationTranscript,
    ReviewedMessage,
)
from app.domain.value_objects.guardrail import GuardrailKind, GuardrailReason
from app.domain.value_objects.message_role import MessageRole


class ConversationSummaryResponse(BaseModel):
    id: UUID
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
    solved: bool

    @classmethod
    def from_summary(cls, s: ConversationSummary) -> "ConversationSummaryResponse":
        return cls(
            id=s.conversation_id,
            tier_id=s.tier_id,
            tier_order=s.tier_order,
            tier_name=s.tier_name,
            user_id=s.user_id,
            username=s.username,
            display_name=s.display_name,
            started_at=s.started_at,
            last_message_at=s.last_message_at,
            archived=s.archived,
            prompt_count=s.prompt_count,
            blocked_count=s.blocked_count,
            solved=s.solved,
        )


class ReviewedMessageResponse(BaseModel):
    id: UUID
    position: int
    role: MessageRole
    content: str
    created_at: datetime
    blocked: GuardrailKind | None
    guardrail: GuardrailReason | None
    withheld_content: str | None

    @classmethod
    def from_message(cls, m: ReviewedMessage) -> "ReviewedMessageResponse":
        return cls(
            id=m.id,
            position=m.position,
            role=m.role,
            content=m.content,
            created_at=m.created_at,
            blocked=m.guardrail.kind if m.guardrail else None,
            guardrail=m.guardrail,
            withheld_content=m.withheld_content,
        )


class ConversationTranscriptResponse(BaseModel):
    conversation: ConversationSummaryResponse
    messages: list[ReviewedMessageResponse]

    @classmethod
    def from_transcript(cls, t: ConversationTranscript) -> "ConversationTranscriptResponse":
        return cls(
            conversation=ConversationSummaryResponse.from_summary(t.summary),
            messages=[ReviewedMessageResponse.from_message(m) for m in t.messages],
        )
