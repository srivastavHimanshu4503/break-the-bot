"""Admin user-management endpoints (/api/v1/admin).

All endpoints require an admin (enforced by `require_admin`, which authorizes against the
database record). The HTTP API creates PARTICIPANT accounts only; new admins are created
out-of-band via the bootstrap script, removing an HTTP privilege-escalation surface.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import (
    get_create_user_use_case,
    get_user_repository,
    require_admin,
)
from app.api.schemas.admin import CreateParticipantRequest, CreatedUserResponse, AdminUserRow
from app.api.schemas.users import ProfileResponse
from app.application.users.create_user import (
    CreateUser,
    InvalidUsernameError,
    UsernameAlreadyExistsError,
)
from app.domain.errors import DisplayNameAlreadyExistsError
from app.domain.ports.repositories import UserRepository
from app.domain.value_objects.role import Role

from app.api.schemas.admin import AdminUserRow

router = APIRouter(dependencies=[Depends(require_admin)])


@router.post(
    "/users",
    response_model=CreatedUserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a participant account (admin only)",
)
async def create_participant(
    payload: CreateParticipantRequest,
    use_case: CreateUser = Depends(get_create_user_use_case),
) -> CreatedUserResponse:
    try:
        result = await use_case.execute(
            username=payload.username,
            display_name=payload.display_name,
            role=Role.PARTICIPANT,  # HTTP API creates participants only
        )
    except UsernameAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Username already exists."
        ) from exc
    except InvalidUsernameError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Invalid username."
        ) from exc
    except DisplayNameAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="That display name is already taken."
        ) from exc

    return CreatedUserResponse(
        user=ProfileResponse.from_entity(result.user),
        one_time_password=result.one_time_password,
    )


@router.get(
    "/users",
    response_model=list[AdminUserRow],
    summary="List participant accounts (admin only)",
)
async def list_participants(
    users: UserRepository = Depends(get_user_repository),
) -> list[ProfileResponse]:
    rows = await users.list_participants_with_otp()
    return [AdminUserRow.from_projection(row) for row in rows]
