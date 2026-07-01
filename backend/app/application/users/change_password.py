"""Change-password use case.

Business rules for a user changing their own password:
  1. The supplied current password must match the stored hash.
  2. The new password is hashed with Argon2 (via the port).
  3. The new hash is persisted and `must_change_password` is cleared (self-service).
  4. The change is committed atomically by the unit of work.

Depends only on domain ports — no FastAPI, SQLAlchemy, or library specifics.
"""

from __future__ import annotations

from app.domain.entities.user import User
from app.domain.ports.repositories import UserRepository
from app.domain.ports.security import PasswordHasher
from app.domain.ports.unit_of_work import UnitOfWork


class InvalidCurrentPasswordError(Exception):
    """Raised when the supplied current password does not match the stored hash."""


class ChangePassword:
    def __init__(
        self,
        users: UserRepository,
        password_hasher: PasswordHasher,
        uow: UnitOfWork,
    ) -> None:
        self._users = users
        self._password_hasher = password_hasher
        self._uow = uow

    async def execute(self, *, user: User, current_password: str, new_password: str) -> None:
        if not self._password_hasher.verify_password(current_password, user.password_hash):
            raise InvalidCurrentPasswordError("Current password is incorrect.")

        new_hash = self._password_hasher.hash_password(new_password)
        # Self-service change satisfies any forced-change requirement, so clear the flag.
        await self._users.update_password(user.id, new_hash, must_change_password=False)
        await self._uow.commit()
