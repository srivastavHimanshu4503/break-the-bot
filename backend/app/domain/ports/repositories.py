"""Repository ports (interfaces).

Defined in the domain and implemented by infrastructure adapters (Phase 2). Application
use cases depend on these abstractions, never on SQLAlchemy. Methods are **business-
oriented** — named for intent (get_by_username, create_user, update_password, ...) rather
than generic CRUD (recorded milestone decision).

We use `typing.Protocol` so adapters satisfy the interface structurally, without inheriting
from it — keeping infrastructure free of any import from a base class here.
"""

from __future__ import annotations

from typing import Protocol
from uuid import UUID

from app.domain.entities.user import User
from app.domain.value_objects.account_status import AccountStatus
from app.domain.value_objects.role import Role


class UserRepository(Protocol):
    """Persistence operations for users, expressed in domain terms."""

    async def get_by_id(self, user_id: UUID) -> User | None: ...

    async def get_by_username(self, username: str) -> User | None:
        """Look up a user by their NORMALIZED (lowercase) username."""
        ...

    async def exists_by_username(self, username: str) -> bool:
        """Return True if a user with this normalized username already exists."""
        ...

    async def create_user(
        self,
        *,
        username: str,
        display_name: str,
        password_hash: str,
        role: Role,
        status: AccountStatus,
        must_change_password: bool,
    ) -> User:
        """Persist and return a new user."""
        ...

    async def update_password(
        self, user_id: UUID, new_password_hash: str, *, must_change_password: bool
    ) -> None:
        """Persist a new password hash and set the must_change_password flag.

        The caller (use case) decides the flag: a self-service change clears it (False);
        an admin password reset can require a forced change (True).
        """
        ...

    async def update_display_name(self, user_id: UUID, display_name: str) -> None: ...

    async def list_participants(self) -> list[User]:
        """Return all participant-role accounts (for admin listing)."""
        ...
