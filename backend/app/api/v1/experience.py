"""Public experience endpoint (/api/v1/experience). See ADR-0014.

Returns the live event's name, briefing and experience document without a token, so the
login page can show the event's pack before anyone signs in. Only the live event is exposed;
drafts stay private.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import get_event_repository
from app.api.schemas.events import PublicExperienceResponse
from app.domain.ports.competition import EventRepository

router = APIRouter()


@router.get(
    "",
    response_model=PublicExperienceResponse,
    summary="The live event's experience pack (public)",
)
async def get_live_experience(
    events: EventRepository = Depends(get_event_repository),
) -> PublicExperienceResponse:
    event = await events.get_live()
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.")
    return PublicExperienceResponse(
        event_name=event.name, story=event.story, experience=event.experience
    )
