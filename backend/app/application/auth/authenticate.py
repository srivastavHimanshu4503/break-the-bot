"""Authenticate use case.

Validates a username/password and issues an access token. Depends only on domain ports —
it has no knowledge of FastAPI, SQLAlchemy, Argon2, or JWT. The delivery layer maps the
errors raised here to HTTP status codes.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass

from app.domain.entities.user import User
from app.domain.ports.repositories import OTPRepository, UserRepository
from app.domain.ports.security import PasswordHasher, TokenService
from app.domain.ports.unit_of_work import UnitOfWork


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
    """Use case: verify credentials and mint an access token.

    On the first successful sign-in it also deletes the account's stored plaintext one-time
    password. Admins need it visible only until the participant has used it; after that the
    password hash on the user row is the only copy. Credentials themselves are unchanged, so
    the same password keeps working for the rest of the event.
    """

    def __init__(
        self,
        users: UserRepository,
        password_hasher: PasswordHasher,
        token_service: TokenService,
        otp: OTPRepository,
        uow: UnitOfWork,
    ) -> None:
        self._users = users
        self._password_hasher = password_hasher
        self._token_service = token_service
        self._otp = otp
        self._uow = uow

    async def execute(self, *, username: str, password: str) -> AuthenticationResult:
        # Normalize to the case-insensitive identity used everywhere (decision: lowercase).
        normalized = username.strip().lower()

        user = await self._users.get_by_username(normalized)
        if user is None:
            raise AuthenticationError("Invalid username or password.")

        # Verify password BEFORE checking status, so an inactive-account response can only
        # be triggered by someone who already knows the correct password.
        # Hashing is deliberately slow CPU work; a worker thread keeps it off the event loop,
        # so a burst of logins at the start of an event doesn't stall every other request
        # (found by tests/load/rehearsal.py).
        if not await asyncio.to_thread(
            self._password_hasher.verify_password, password, user.password_hash
        ):
            raise AuthenticationError("Invalid username or password.")

        if not user.can_authenticate:
            raise InactiveAccountError("Account is not active.")

        token = self._token_service.create_access_token(
            subject=str(user.id),
            username=user.username,
            role=user.role,
        )

        # First sign-in: the one-time password has been used, so stop storing it in plaintext.
        if await self._otp.delete_for_user(user.id):
            await self._uow.commit()

        return AuthenticationResult(access_token=token, user=user)
