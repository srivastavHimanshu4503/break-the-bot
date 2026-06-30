"""Authenticate use case.

Validates a username/password and issues an access token. Depends only on domain ports —
it has no knowledge of FastAPI, SQLAlchemy, Argon2, or JWT. The delivery layer maps the
errors raised here to HTTP status codes.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.domain.entities.user import User
from app.domain.ports.repositories import UserRepository
from app.domain.ports.security import PasswordHasher, TokenService


class AuthenticationError(Exception):
    """Raised when the username does not exist or the password is wrong.

    Intentionally indistinguishable between the two cases to avoid user enumeration.
    """


class InactiveAccountError(Exception):
    """Raised when credentials are valid but the account is not ACTIVE.

    Only reachable after a correct password, so it does not leak which accounts exist.
    """


@dataclass(frozen=True)
class AuthenticationResult:
    """Outcome of a successful authentication."""

    access_token: str
    user: User


class AuthenticateUser:
    """Use case: verify credentials and mint an access token."""

    def __init__(
        self,
        users: UserRepository,
        password_hasher: PasswordHasher,
        token_service: TokenService,
    ) -> None:
        self._users = users
        self._password_hasher = password_hasher
        self._token_service = token_service

    async def execute(self, *, username: str, password: str) -> AuthenticationResult:
        # Normalize to the case-insensitive identity used everywhere (decision: lowercase).
        normalized = username.strip().lower()

        user = await self._users.get_by_username(normalized)
        if user is None:
            raise AuthenticationError("Invalid username or password.")

        # Verify password BEFORE checking status, so an inactive-account response can only
        # be triggered by someone who already knows the correct password.
        if not self._password_hasher.verify_password(password, user.password_hash):
            raise AuthenticationError("Invalid username or password.")

        if not user.can_authenticate:
            raise InactiveAccountError("Account is not active.")

        token = self._token_service.create_access_token(
            subject=str(user.id),
            username=user.username,
            role=user.role,
        )
        return AuthenticationResult(access_token=token, user=user)
