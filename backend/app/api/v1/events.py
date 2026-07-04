"""Participant-facing event endpoints (/api/v1/event)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import (
    get_current_user,
    get_enroll_use_case,
    get_event_repository,
)
from app.api.schemas.events import EventResponse
from app.api.schemas.participation import ProgressResponse
from app.application.participation.enroll import EnrollInEvent
from app.application.participation.errors import AlreadyEnrolledError, NoLiveEventError
from app.domain.entities.user import User
from app.domain.ports.competition import EventRepository

router = APIRouter()


@router.get("", response_model=EventResponse, summary="Get the current live event")
async def get_current_event(
    _current_user: User = Depends(get_current_user),
    events: EventRepository = Depends(get_event_repository),
) -> EventResponse:
    event = await events.get_live()
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.")
    return EventResponse.from_entity(event)


@router.post(
    "/enter",
    response_model=ProgressResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Enroll the current user in the live event",
)
async def enter_event(
    current_user: User = Depends(get_current_user),
    use_case: EnrollInEvent = Depends(get_enroll_use_case),
) -> ProgressResponse:
    try:
        participation = await use_case.execute(user_id=current_user.id)
    except NoLiveEventError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No live event to enter."
        ) from exc
    except AlreadyEnrolledError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are already enrolled in this event.",
        ) from exc
    # A freshly enrolled participant has solved nothing yet, so their score is 0.
    return ProgressResponse.from_entity(participation, total_score=0)
