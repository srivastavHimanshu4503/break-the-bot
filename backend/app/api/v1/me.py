"""Self-service profile endpoints (/api/v1/me).

Every endpoint operates exclusively on the authenticated user resolved by
`get_current_user` — there is no user-id parameter, so a caller can only ever act on
themselves.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.dependencies import get_current_user, get_update_display_name_use_case
from app.api.schemas.users import ProfileResponse, UpdateDisplayNameRequest
from app.application.users.update_display_name import UpdateDisplayName
from app.domain.entities.user import User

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
    updated = await use_case.execute(user=current_user, display_name=payload.display_name)
    return ProfileResponse.from_entity(updated)
