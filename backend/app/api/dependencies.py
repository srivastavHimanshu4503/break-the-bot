"""Composition root for the API layer.

This is where domain ports are bound to concrete infrastructure adapters and assembled into
use cases, using FastAPI's dependency injection. Swapping an implementation (e.g. a
different password hasher or token service) is a change here and nowhere else.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.auth.authenticate import AuthenticateUser
from app.core.config import Settings, get_settings
from app.domain.entities.user import User
from app.domain.ports.repositories import UserRepository
from app.domain.ports.security import InvalidTokenError, PasswordHasher, TokenService
from app.infrastructure.db.repositories.user_repository import SQLAlchemyUserRepository
from app.infrastructure.db.session import get_db
from app.infrastructure.security.password_hasher import Argon2PasswordHasher
from app.infrastructure.security.token_service import JwtTokenService

# Extracts "Authorization: Bearer <token>"; 403 automatically if the header is absent.
_bearer_scheme = HTTPBearer(auto_error=True)

# The password hasher is stateless and cheap to reuse across requests.
_password_hasher = Argon2PasswordHasher()


# --- Port providers (bind interfaces to adapters) ---

def get_user_repository(session: AsyncSession = Depends(get_db)) -> UserRepository:
    return SQLAlchemyUserRepository(session)


def get_password_hasher() -> PasswordHasher:
    return _password_hasher


def get_token_service(settings: Settings = Depends(get_settings)) -> TokenService:
    return JwtTokenService(
        secret_key=settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
        access_token_expire_minutes=settings.access_token_expire_minutes,
    )


# --- Use case providers ---

def get_authenticate_use_case(
    users: UserRepository = Depends(get_user_repository),
    password_hasher: PasswordHasher = Depends(get_password_hasher),
    token_service: TokenService = Depends(get_token_service),
) -> AuthenticateUser:
    return AuthenticateUser(
        users=users, password_hasher=password_hasher, token_service=token_service
    )


# --- Authenticated-user dependency ---

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer_scheme),
    token_service: TokenService = Depends(get_token_service),
    users: UserRepository = Depends(get_user_repository),
) -> User:
    """Resolve the authenticated user from the bearer token.

    SOURCE OF TRUTH (ADR-0007): the token is used ONLY to identify the subject (user id).
    The user is then loaded fresh from the database and all authorization/state decisions
    use that record — the token's `role` claim is informational and ignored here. A
    validly-signed token is rejected if the account no longer exists or is not ACTIVE, so
    an admin disabling/locking an account (or changing a role) takes effect on the next
    request.
    """
    try:
        payload = token_service.verify_access_token(credentials.credentials)
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    try:
        user_id = UUID(payload.subject)
    except (ValueError, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user = await users.get_by_id(user_id)
    if user is None or not user.can_authenticate:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is no longer valid.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user
