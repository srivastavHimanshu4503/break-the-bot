"""Auth delivery endpoints (/api/v1/auth)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import (
    get_authenticate_use_case,
    get_change_password_use_case,
    get_current_user,
)
from app.api.schemas.auth import LoginRequest, LoginResponse, UserResponse
from app.api.schemas.users import ChangePasswordRequest, MessageResponse
from app.application.auth.authenticate import (
    AuthenticateUser,
    AuthenticationError,
    InactiveAccountError,
)
from app.application.users.change_password import ChangePassword, InvalidCurrentPasswordError
from app.domain.entities.user import User

router = APIRouter()


@router.post(
    "/login",
    response_model=LoginResponse,
    summary="Authenticate with username/password and obtain an access token",
)
async def login(
    payload: LoginRequest,
    use_case: AuthenticateUser = Depends(get_authenticate_use_case),
) -> LoginResponse:
    try:
        result = await use_case.execute(username=payload.username, password=payload.password)
    except AuthenticationError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except InactiveAccountError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is not active.",
        ) from exc

    return LoginResponse(
        access_token=result.access_token,
        must_change_password=result.user.must_change_password,
        user=UserResponse.from_entity(result.user),
    )


@router.post(
    "/change-password",
    response_model=MessageResponse,
    summary="Change the authenticated user's own password",
)
async def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    use_case: ChangePassword = Depends(get_change_password_use_case),
) -> MessageResponse:
    try:
        await use_case.execute(
            user=current_user,
            current_password=payload.current_password,
            new_password=payload.new_password,
        )
    except InvalidCurrentPasswordError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        ) from exc

    return MessageResponse(detail="Password changed successfully.")
