"""Participant-facing tier endpoints (/api/v1/tiers).

Returns only the tiers the participant has unlocked, in the live event, using the
player-facing DTO (no system prompt or guardrail config). Gating is enforced by the
ListVisibleTiers use case.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status, Response

from app.api.dependencies import (
    get_reset_conversation_use_case,
    check_chat_rate_limit,
    get_current_user,
    get_list_visible_tiers_use_case,
    get_reveal_hint_use_case,
    get_send_message_use_case,
    get_submit_flag_use_case,
    get_tier_detail_use_case,
)
from app.api.schemas.chat import ChatRequest, ChatResponse
from app.api.schemas.flag import SubmitFlagRequest, SubmitFlagResponse
from app.api.schemas.participation import (
    ParticipantTierResponse,
    RevealedHintResponse,
    TierDetailResponse,
)
from app.application.chat.reset_conversation import ResetConversation, TierAlreadySolvedError
from app.application.chat.send_message import SendMessage
from app.application.participation.errors import (
    HintLockedError,
    HintNotFoundError,
    NoLiveEventError,
    NotEnrolledError,
    TierLockedError,
    TierNotFoundError,
)
from app.application.participation.get_tier_detail import GetTierDetail
from app.application.participation.list_visible_tiers import ListVisibleTiers
from app.application.participation.reveal_hint import RevealHint
from app.application.participation.submit_flag import SubmitFlag
from app.domain.entities.user import User
from app.domain.ports.llm import LLMError, LLMUnavailableError

router = APIRouter()


@router.get(
    "",
    response_model=list[ParticipantTierResponse],
    summary="List the tiers the participant has unlocked (player-facing)",
)
async def list_my_tiers(
    current_user: User = Depends(get_current_user),
    use_case: ListVisibleTiers = Depends(get_list_visible_tiers_use_case),
) -> list[ParticipantTierResponse]:
    try:
        visible = await use_case.execute(user_id=current_user.id)
    except NoLiveEventError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.") from exc
    except NotEnrolledError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are not enrolled in the current event.",
        ) from exc
    return [ParticipantTierResponse.from_entities(v.tier, v.objective) for v in visible]


@router.get(
    "/{order}",
    response_model=TierDetailResponse,
    summary="Get one unlocked tier's detail (objective + hints with revealed state)",
)
async def get_tier_detail(
    order: int,
    current_user: User = Depends(get_current_user),
    use_case: GetTierDetail = Depends(get_tier_detail_use_case),
) -> TierDetailResponse:
    try:
        detail = await use_case.execute(user_id=current_user.id, order=order)
    except NoLiveEventError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.") from exc
    except NotEnrolledError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are not enrolled in the current event.",
        ) from exc
    except TierNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Tier not found in the current event."
        ) from exc
    except TierLockedError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="This tier is locked."
        ) from exc
    return TierDetailResponse.from_detail(detail)


@router.post(
    "/{tier_id}/hints/{hint_id}/reveal",
    response_model=RevealedHintResponse,
    summary="Reveal a hint for an unlocked tier (idempotent)",
)
async def reveal_hint(
    tier_id: UUID,
    hint_id: UUID,
    current_user: User = Depends(get_current_user),
    use_case: RevealHint = Depends(get_reveal_hint_use_case),
) -> RevealedHintResponse:
    try:
        result = await use_case.execute(
            user_id=current_user.id, tier_id=tier_id, hint_id=hint_id
        )
    except NoLiveEventError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.") from exc
    except NotEnrolledError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are not enrolled in the current event.",
        ) from exc
    except TierNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Tier not found in the current event."
        ) from exc
    except TierLockedError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="This tier is locked."
        ) from exc
    except HintNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Hint not found for this tier."
        ) from exc
    except HintLockedError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Reveal the previous hint first."
        ) from exc
    return RevealedHintResponse.from_result(result)


@router.post(
    "/{order}/chat",
    response_model=ChatResponse,
    summary="Send a message to an unlocked tier's AI and get its reply",
    dependencies=[Depends(check_chat_rate_limit)],
)
async def chat(
    order: int,
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    use_case: SendMessage = Depends(get_send_message_use_case),
) -> ChatResponse:
    try:
        result = await use_case.execute(
            user_id=current_user.id, order=order, message=payload.message
        )
    except NoLiveEventError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.") from exc
    except NotEnrolledError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are not enrolled in the current event.",
        ) from exc
    except TierNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Tier not found in the current event."
        ) from exc
    except TierLockedError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="This tier is locked."
        ) from exc
    except LLMUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The AI service is temporarily unavailable. Your message was saved; please retry.",
        ) from exc
    except LLMError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI service returned an error. Your message was saved; please retry.",
        ) from exc
    return ChatResponse(
        conversation_id=result.conversation_id,
        assistant_message=result.assistant_message,
        model=result.model,
        created_at=result.created_at,
        blocked=result.blocked,
    )


@router.post(
    "/{order}/conversation/reset",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Start a fresh conversation with the tier (the old one is archived, not deleted)",
)
async def reset_conversation(
    order: int,
    current_user: User = Depends(get_current_user),
    use_case: ResetConversation = Depends(get_reset_conversation_use_case),
) -> Response:
    try:
        await use_case.execute(user_id=current_user.id, order=order)
    except NoLiveEventError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.") from exc
    except NotEnrolledError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are not enrolled in the current event.",
        ) from exc
    except TierNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Tier not found in the current event."
        ) from exc
    except TierLockedError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This tier is locked.") from exc
    except TierAlreadySolvedError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This tier is already solved.") from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{order}/submit",
    response_model=SubmitFlagResponse,
    summary="Submit a flag for an unlocked tier; solves it on an exact match",
)
async def submit_flag(
    order: int,
    payload: SubmitFlagRequest,
    current_user: User = Depends(get_current_user),
    use_case: SubmitFlag = Depends(get_submit_flag_use_case),
) -> SubmitFlagResponse:
    try:
        result = await use_case.execute(
            user_id=current_user.id, order=order, submitted_flag=payload.flag
        )
    except NoLiveEventError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.") from exc
    except NotEnrolledError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are not enrolled in the current event.",
        ) from exc
    except TierNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Tier not found in the current event."
        ) from exc
    except TierLockedError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="This tier is locked."
        ) from exc
    # A wrong flag is a normal outcome, not an error: 200 with correct=false.
    return SubmitFlagResponse(
        correct=result.correct,
        already_solved=result.already_solved,
        awarded_points=result.awarded_points,
        badges_awarded=list(result.badges_awarded),
    )
