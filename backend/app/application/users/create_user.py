"""Create-user use case (admin provisioning / bootstrap).

Creates a new account: normalize the username, ensure it's unique, hash a one-time
password, persist the user as ACTIVE, and commit. Returns the created user together with
the plaintext one-time password so the caller (an admin, or the bootstrap script) can
distribute it. Only the hash is ever stored. Credentials stay valid for the whole event;
there is no forced password change.

Depends only on domain ports, so the identical logic runs from the admin HTTP endpoint and
from the CLI bootstrap script.
"""

from __future__ import annotations

import secrets
import string
from dataclasses import dataclass

from app.domain.entities.user import User
from app.domain.errors import DisplayNameAlreadyExistsError
from app.domain.ports.repositories import (
    UserRepository,
    OTPRepository,
)
from app.domain.ports.security import PasswordHasher
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.value_objects.account_status import AccountStatus
from app.domain.value_objects.display_name import normalize_display_name
from app.domain.value_objects.role import Role

# Cryptographically strong source (NOT the `random` module) for generated passwords.
_PASSWORD_ALPHABET = string.ascii_letters + string.digits
_GENERATED_PASSWORD_LENGTH = 16


def _generate_password() -> str:
    return "".join(secrets.choice(_PASSWORD_ALPHABET) for _ in range(_GENERATED_PASSWORD_LENGTH))


class UsernameAlreadyExistsError(Exception):
    """Raised when an account with the (normalized) username already exists."""


class InvalidUsernameError(Exception):
    """Raised when the supplied username is empty after normalization."""


@dataclass(frozen=True)
class CreateUserResult:
    user: User
    one_time_password: str  # plaintext to distribute once; never persisted in plaintext


class CreateUser:
    def __init__(
        self,
        users: UserRepository,
        otp: OTPRepository,
        password_hasher: PasswordHasher,
        uow: UnitOfWork,
    ) -> None:
        self._users = users
        self._otp = otp
        self._password_hasher = password_hasher
        self._uow = uow

    async def execute(
        self,
        *,
        username: str,
        display_name: str | None = None,
        role: Role = Role.PARTICIPANT,
        password: str | None = None,
    ) -> CreateUserResult:
        normalized = username.strip().lower()
        if not normalized:
            raise InvalidUsernameError("Username must not be empty.")

        if await self._users.exists_by_username(normalized):
            raise UsernameAlreadyExistsError(f"Username '{normalized}' already exists.")

        plaintext = password or _generate_password()
        # Display name defaults to the username until the user changes it (decision).
        resolved_display_name = normalize_display_name(display_name or "") or normalized
        # Friendly pre-check; the DB unique index is the authoritative guard (race-safe).
        if await self._users.exists_by_display_name(resolved_display_name):
            raise DisplayNameAlreadyExistsError(
                f"Display name '{resolved_display_name}' is already taken."
            )

        user = await self._users.create_user(
            username=normalized,
            display_name=resolved_display_name,
            password_hash=self._password_hasher.hash_password(plaintext),
            role=role,
            status=AccountStatus.ACTIVE,
        )

        await self._otp.create_otp(
            user_id=user.id,
            username=user.username,
            otp_value=plaintext,
        )

        await self._uow.commit()
        return CreateUserResult(user=user, one_time_password=plaintext)
