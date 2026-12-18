"""Admin conversation review (/api/v1/admin/...). Admin-only, read-only.

Lets admins read how players talked to each tier, including what the guardrails withheld
(ADR-0016), to tune tiers. Plain reads through a read repository, like the admin summary:
there is no rule here beyond "the event must exist".
"""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.dependencies import (
    get_conversation_review_repository,
    get_event_repository,
    require_admin,
)
from app.api.schemas.conversation_review import (
    ConversationSummaryResponse,
    ConversationTranscriptResponse,
)
from app.domain.ports.competition import EventRepository
from app.domain.ports.conversation_review import ConversationReviewRepository

router = APIRouter(dependencies=[Depends(require_admin)])


@router.get(
    "/events/{event_id}/conversations",
    response_model=list[ConversationSummaryResponse],
    summary="List an event's player conversations, most recent activity first",
)
async def list_conversations(
    event_id: UUID,
    tier_id: UUID | None = Query(default=None, description="Only this tier's conversations"),
    blocked_only: bool = Query(default=False, description="Only conversations with a guardrail block"),
    events: EventRepository = Depends(get_event_repository),
    reviews: ConversationReviewRepository = Depends(get_conversation_review_repository),
) -> list[ConversationSummaryResponse]:
    if await events.get_by_id(event_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    summaries = await reviews.list_for_event(event_id, tier_id=tier_id, blocked_only=blocked_only)
    return [ConversationSummaryResponse.from_summary(s) for s in summaries]


@router.get(
    "/conversations/{conversation_id}",
    response_model=ConversationTranscriptResponse,
    summary="Read one conversation, including replies the guardrails withheld",
)
async def get_conversation(
    conversation_id: UUID,
    reviews: ConversationReviewRepository = Depends(get_conversation_review_repository),
) -> ConversationTranscriptResponse:
    transcript = await reviews.get_transcript(conversation_id)
    if transcript is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return ConversationTranscriptResponse.from_transcript(transcript)
