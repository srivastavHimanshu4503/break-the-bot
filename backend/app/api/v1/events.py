"""Participant-facing event endpoint (/api/v1/event)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import get_current_user, get_event_repository
from app.api.schemas.events import EventResponse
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
