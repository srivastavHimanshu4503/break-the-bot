"""Admin event-management endpoints (/api/v1/admin). Admin-only."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import (
    get_create_event_use_case,
    get_delete_event_use_case,
    get_event_repository,
    get_restart_event_use_case,
    get_set_event_status_use_case,
    get_update_event_use_case,
    require_admin,
)
from app.api.schemas.events import CreateEventRequest, EventResponse, UpdateEventRequest
from app.application.events.create_event import CreateEvent
from app.application.events.experience import UnknownAssetError
from app.application.events.delete_event import CannotDeleteLiveEventError, DeleteEvent
from app.application.events.restart_event import CannotRestartDraftEventError, RestartEvent
from app.application.events.set_event_status import (
    AnotherEventAlreadyLiveError,
    EventNotFoundError,
    SetEventStatus,
)
from app.application.events.update_event import UpdateEvent
from app.domain.ports.competition import EventRepository
from app.domain.value_objects.event_status import EventStatus

router = APIRouter(dependencies=[Depends(require_admin)])


@router.post(
    "/events",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an event (draft)",
)
async def create_event(
    payload: CreateEventRequest,
    use_case: CreateEvent = Depends(get_create_event_use_case),
) -> EventResponse:
    try:
        event = await use_case.execute(
            name=payload.name,
            starts_at=payload.starts_at,
            ends_at=payload.ends_at,
            story=payload.story,
            experience=payload.stored_experience(),
        )
    except UnknownAssetError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"The experience refers to images that are not uploaded: {', '.join(exc.missing)}",
        ) from exc
    return EventResponse.from_entity(event)


@router.put(
    "/events/{event_id}",
    response_model=EventResponse,
    summary="Edit an event's name / start / end / story / experience (status is not editable)",
)
async def update_event(
    event_id: UUID,
    payload: UpdateEventRequest,
    use_case: UpdateEvent = Depends(get_update_event_use_case),
) -> EventResponse:
    try:
        event = await use_case.execute(
            event_id=event_id,
            name=payload.name,
            starts_at=payload.starts_at,
            ends_at=payload.ends_at,
            story=payload.story,
            experience=payload.stored_experience(),
        )
    except EventNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.") from exc
    except UnknownAssetError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"The experience refers to images that are not uploaded: {', '.join(exc.missing)}",
        ) from exc
    return EventResponse.from_entity(event)


@router.get("/events", response_model=list[EventResponse], summary="List all events")
async def list_events(
    events: EventRepository = Depends(get_event_repository),
) -> list[EventResponse]:
    return [EventResponse.from_entity(e) for e in await events.list_all()]


@router.post(
    "/events/{event_id}/activate",
    response_model=EventResponse,
    summary="Activate an event (set it LIVE)",
)
async def activate_event(
    event_id: UUID,
    use_case: SetEventStatus = Depends(get_set_event_status_use_case),
) -> EventResponse:
    try:
        event = await use_case.execute(event_id=event_id, status=EventStatus.LIVE)
    except EventNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.") from exc
    except AnotherEventAlreadyLiveError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Another event is already live."
        ) from exc
    return EventResponse.from_entity(event)


@router.post(
    "/events/{event_id}/end",
    response_model=EventResponse,
    summary="End an event (set it ENDED)",
)
async def end_event(
    event_id: UUID,
    use_case: SetEventStatus = Depends(get_set_event_status_use_case),
) -> EventResponse:
    try:
        event = await use_case.execute(event_id=event_id, status=EventStatus.ENDED)
    except EventNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.") from exc
    return EventResponse.from_entity(event)


@router.post(
    "/events/{event_id}/restart",
    response_model=EventResponse,
    summary="Restart an event (reset gameplay progress and re-open it LIVE)",
)
async def restart_event(
    event_id: UUID,
    use_case: RestartEvent = Depends(get_restart_event_use_case),
) -> EventResponse:
    try:
        event = await use_case.execute(event_id=event_id)
    except EventNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.") from exc
    except CannotRestartDraftEventError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A draft event cannot be restarted; activate it instead.",
        ) from exc
    except AnotherEventAlreadyLiveError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Another event is already live."
        ) from exc
    return EventResponse.from_entity(event)


@router.delete(
    "/events/{event_id}",
    summary="Delete an event",
)
async def delete_event(
    event_id: UUID,
    use_case: DeleteEvent = Depends(get_delete_event_use_case),
) -> dict:
    try:
        await use_case.execute(event_id=event_id)
        return {"success": True}
    except EventNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.") from exc
    except CannotDeleteLiveEventError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A live event cannot be deleted; end it first.",
        ) from exc
