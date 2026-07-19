"""Admin-facing leaderboard endpoint (/api/v1/admin/leaderboard). Admin-only.

Returns the current LIVE event's leaderboard — the SAME ranking as the participant leaderboard.
It reuses the existing `GetLeaderboard` use case and `LeaderboardResponse` DTO (one source of
truth for ranking); nothing about the ordering is re-implemented here. The admin is passed as
`current_user_id` for `is_me`, so if they happen to be enrolled their row is flagged; otherwise
`me` is null (an admin viewing others' standings).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import get_current_user, get_leaderboard_use_case, require_admin
from app.api.schemas.leaderboard import LeaderboardResponse
from app.application.leaderboard.get_leaderboard import GetLeaderboard
from app.application.participation.errors import NoLiveEventError
from app.domain.entities.user import User

router = APIRouter(dependencies=[Depends(require_admin)])


@router.get(
    "/leaderboard",
    response_model=LeaderboardResponse,
    summary="Get the live event's leaderboard (admin view; same ranking as participants')",
)
async def get_admin_leaderboard(
    current_user: User = Depends(get_current_user),
    use_case: GetLeaderboard = Depends(get_leaderboard_use_case),
) -> LeaderboardResponse:
    try:
        result = await use_case.execute()
    except NoLiveEventError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No live event.") from exc
    return LeaderboardResponse.from_result(result, current_user_id=current_user.id)
