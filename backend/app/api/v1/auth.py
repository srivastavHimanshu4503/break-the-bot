"""Auth delivery endpoints (/api/v1/auth)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import get_authenticate_use_case
from app.api.schemas.auth import LoginRequest, LoginResponse, UserResponse
from app.application.auth.authenticate import (
    AuthenticateUser,
    AuthenticationError,
    InactiveAccountError,
)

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
