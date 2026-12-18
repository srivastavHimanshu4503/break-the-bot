"""Admin per-tier statistics (/api/v1/admin/events/{event_id}/stats). Admin-only, read-only.

How each tier of an event is playing: reach, attempts, solves, prompts to solve, hints used
and how often the guardrails fired (ADR-0016). Used to tune tier difficulty.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import get_event_repository, get_tier_stats_repository, require_admin
from app.api.schemas.tier_stats import TierStatsResponse
from app.domain.ports.competition import EventRepository
from app.domain.ports.tier_stats import TierStatsRepository

router = APIRouter(dependencies=[Depends(require_admin)])


@router.get(
    "/events/{event_id}/stats",
    response_model=list[TierStatsResponse],
    summary="Per-tier play statistics for an event, in tier order",
)
async def event_tier_stats(
    event_id: UUID,
    events: EventRepository = Depends(get_event_repository),
    stats: TierStatsRepository = Depends(get_tier_stats_repository),
) -> list[TierStatsResponse]:
    if await events.get_by_id(event_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    return [TierStatsResponse.from_stats(s) for s in await stats.for_event(event_id)]
