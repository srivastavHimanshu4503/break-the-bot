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
from app.application.events.create_event import CreateEvent
from app.application.events.set_event_status import SetEventStatus
from app.application.users.change_password import ChangePassword
from app.application.users.create_user import CreateUser
from app.application.users.update_display_name import UpdateDisplayName
from app.core.config import Settings, get_settings
from app.domain.entities.user import User
from app.domain.ports.competition import EventRepository
from app.domain.ports.repositories import UserRepository
from app.domain.ports.security import InvalidTokenError, PasswordHasher, TokenService
from app.domain.ports.unit_of_work import UnitOfWork
from app.infrastructure.db.repositories.event_repository import SQLAlchemyEventRepository
from app.infrastructure.db.repositories.user_repository import SQLAlchemyUserRepository
from app.infrastructure.db.session import get_db
from app.infrastructure.db.unit_of_work import SqlAlchemyUnitOfWork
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


def get_unit_of_work(session: AsyncSession = Depends(get_db)) -> UnitOfWork:
    # Shares the per-request session (Depends(get_db) is cached) with the repository, so
    # repository changes and this commit() are one transaction.
    return SqlAlchemyUnitOfWork(session)


# --- Use case providers ---

def get_authenticate_use_case(
    users: UserRepository = Depends(get_user_repository),
    password_hasher: PasswordHasher = Depends(get_password_hasher),
    token_service: TokenService = Depends(get_token_service),
) -> AuthenticateUser:
    return AuthenticateUser(
        users=users, password_hasher=password_hasher, token_service=token_service
    )


def get_change_password_use_case(
    users: UserRepository = Depends(get_user_repository),
    password_hasher: PasswordHasher = Depends(get_password_hasher),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> ChangePassword:
    return ChangePassword(users=users, password_hasher=password_hasher, uow=uow)


def get_update_display_name_use_case(
    users: UserRepository = Depends(get_user_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> UpdateDisplayName:
    return UpdateDisplayName(users=users, uow=uow)


def get_create_user_use_case(
    users: UserRepository = Depends(get_user_repository),
    password_hasher: PasswordHasher = Depends(get_password_hasher),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> CreateUser:
    return CreateUser(users=users, password_hasher=password_hasher, uow=uow)


# --- Competition: events ---

def get_event_repository(session: AsyncSession = Depends(get_db)) -> EventRepository:
    return SQLAlchemyEventRepository(session)


def get_create_event_use_case(
    events: EventRepository = Depends(get_event_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> CreateEvent:
    return CreateEvent(events=events, uow=uow)


def get_set_event_status_use_case(
    events: EventRepository = Depends(get_event_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> SetEventStatus:
    return SetEventStatus(events=events, uow=uow)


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


async def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Authorize an admin-only endpoint.

    Authorization uses the DATABASE record resolved by get_current_user (ADR-0007), not the
    token's role claim — so a user demoted from admin loses access on their next request.
    """
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges are required.",
        )
    return current_user
