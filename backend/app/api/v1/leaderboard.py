"""Participant-facing leaderboard endpoint (/api/v1/leaderboard).

Returns the current LIVE event's leaderboard only. Any authenticated user may read it; the
caller's own row is flagged (`is_me`) and summarised (`me`). No event id is accepted from the
client, so participants can only ever see the live event.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import get_current_user, get_leaderboard_use_case
from app.api.schemas.leaderboard import LeaderboardResponse
from app.application.leaderboard.get_leaderboard import GetLeaderboard
from app.application.participation.errors import NoLiveEventError
from app.domain.entities.user import User

router = APIRouter()


@router.get(
    "",
    response_model=LeaderboardResponse,
    summary="Get the live event's leaderboard (ranked; the caller's row is flagged)",
)
async def get_leaderboard(
    current_user: User = Depends(get_current_user),
    use_case: GetLeaderboard = Depends(get_leaderboard_use_case),
) -> LeaderboardResponse:
    try:
        result = await use_case.execute()
    except NoLiveEventError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.") from exc
    return LeaderboardResponse.from_result(result, current_user_id=current_user.id)
