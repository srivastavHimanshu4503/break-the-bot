"""Repository ports (interfaces).

Defined in the domain and implemented by infrastructure adapters (Phase 2). Application
use cases depend on these abstractions, never on SQLAlchemy. Methods are **business-
oriented** — named for intent (get_by_username, create_user, update_display_name, ...) rather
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
from app.domain.read_models.admin_user_row import AdminUserRowProjection

class UserRepository(Protocol):
    """Persistence operations for users, expressed in domain terms."""

    async def get_by_id(self, user_id: UUID) -> User | None: ...

    async def get_by_username(self, username: str) -> User | None:
        """Look up a user by their NORMALIZED (lowercase) username."""
        ...

    async def exists_by_username(self, username: str) -> bool:
        """Return True if a user with this normalized username already exists."""
        ...

    async def exists_by_display_name(
        self, display_name: str, *, exclude_user_id: UUID | None = None
    ) -> bool:
        """Return True if another user already has this display name (case-insensitive).

        Comparison is case-insensitive (ADR decision for Issue #1). `exclude_user_id` skips one
        user's own row so a self-update (e.g. changing only the casing of your own name) does
        not conflict with itself. The authoritative guard is the DB unique index (added in
        Phase 2); this check exists to produce a friendly message before the write.
        """
        ...

    async def create_user(
        self,
        *,
        username: str,
        display_name: str,
        password_hash: str,
        role: Role,
        status: AccountStatus,
    ) -> User:
        """Persist and return a new user."""
        ...

    async def update_display_name(self, user_id: UUID, display_name: str) -> None: ...

    async def admin_exists(self) -> bool:
        """Return True if at least one admin-role account already exists.

        Used to enforce the single-administrator rule at the application layer (Issue #2):
        admin creation is refused when one already exists. Implemented by the adapter in
        Phase 2; nothing calls it until the CreateAdmin use case lands in Phase 3.
        """
        ...

    async def list_participants(self) -> list[User]:
        """Return all participant-role accounts (for admin listing)."""
        ...

    async def list_participants_with_otp(self) -> list[AdminUserRowProjection]:
        """Return participant accounts together with their one-time password for the admin dashboard."""
        ...

class OTPRepository(Protocol):

    async def create_otp(
        self,
        *,
        user_id: UUID,
        username: str,
        otp_value: str,
    ) -> None:
        ...

    async def delete_for_user(self, user_id: UUID) -> bool:
        """Delete the user's stored one-time password. Return True if one existed."""
        ...