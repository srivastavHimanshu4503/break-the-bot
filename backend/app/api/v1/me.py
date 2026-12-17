"""Self-service profile endpoints (/api/v1/me).

Every endpoint operates exclusively on the authenticated user resolved by
`get_current_user` — there is no user-id parameter, so a caller can only ever act on
themselves.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import (
    get_badge_repository,
    get_current_user,
    get_event_repository,
    get_participation_repository,
    get_tier_completion_repository,
    get_update_display_name_use_case,
)
from app.api.schemas.participation import ProgressResponse
from app.api.schemas.users import ProfileResponse, UpdateDisplayNameRequest
from app.application.users.update_display_name import UpdateDisplayName
from app.domain.entities.user import User
from app.domain.errors import DisplayNameAlreadyExistsError, InvalidDisplayNameError
from app.domain.ports.badges import BadgeRepository
from app.domain.ports.competition import (
    EventRepository,
    ParticipationRepository,
    TierCompletionRepository,
)

router = APIRouter()


@router.get("", response_model=ProfileResponse, summary="Get the authenticated user's profile")
async def get_my_profile(current_user: User = Depends(get_current_user)) -> ProfileResponse:
    return ProfileResponse.from_entity(current_user)


@router.patch(
    "/display-name",
    response_model=ProfileResponse,
    summary="Update the authenticated user's display name",
)
async def update_my_display_name(
    payload: UpdateDisplayNameRequest,
    current_user: User = Depends(get_current_user),
    use_case: UpdateDisplayName = Depends(get_update_display_name_use_case),
) -> ProfileResponse:
    try:
        updated = await use_case.execute(user=current_user, display_name=payload.display_name)
    except InvalidDisplayNameError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Display name must not be blank.",
        ) from exc
    except DisplayNameAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="That display name is already taken."
        ) from exc
    return ProfileResponse.from_entity(updated)


@router.get(
    "/progress",
    response_model=ProgressResponse,
    summary="Get the current user's progress in the live event",
)
async def get_my_progress(
    current_user: User = Depends(get_current_user),
    events: EventRepository = Depends(get_event_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    completions: TierCompletionRepository = Depends(get_tier_completion_repository),
    badges: BadgeRepository = Depends(get_badge_repository),
) -> ProgressResponse:
    event = await events.get_live()
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.")
    participation = await participations.get_for_user_and_event(current_user.id, event.id)
    if participation is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are not enrolled in the current event.",
        )
    # total_score is scoped to THIS participation, so a caller only ever sees their own score.
    total_score = await completions.total_awarded_points(participation.id)
    return ProgressResponse.from_entity(
        participation,
        total_score=total_score,
        badges=await badges.list_for_participation(participation.id),
    )
