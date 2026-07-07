"""Create-admin use case (single-administrator rule).

Enforces that at most one administrator exists. It does NOT duplicate account-creation logic:
it composes the generic `CreateUser` use case and only adds the single-admin policy. `CreateUser`
stays role-agnostic; the "only one admin" rule lives here alone.

Idempotency note: re-running the bootstrap for the SAME admin username is not treated as "a
second admin". In that case we still delegate to `CreateUser`, which raises
`UsernameAlreadyExistsError` — preserving the script's existing idempotent behavior. Only an
admin under a DIFFERENT username triggers the refusal.
"""

from __future__ import annotations

from app.application.users.create_user import CreateUser, CreateUserResult
from app.domain.errors import AdminAlreadyExistsError
from app.domain.ports.repositories import UserRepository
from app.domain.value_objects.role import Role


class CreateAdmin:
    def __init__(self, users: UserRepository, create_user: CreateUser) -> None:
        self._users = users
        self._create_user = create_user

    async def execute(
        self,
        *,
        username: str,
        password: str | None = None,
        display_name: str | None = None,
    ) -> CreateUserResult:
        normalized = username.strip().lower()
        # Refuse a second administrator — but not when re-running for the SAME admin username,
        # which stays idempotent via CreateUser's UsernameAlreadyExistsError (unchanged behavior).
        if await self._users.admin_exists() and not await self._users.exists_by_username(
            normalized
        ):
            raise AdminAlreadyExistsError(
                "An administrator already exists; refusing to create another."
            )
        return await self._create_user.execute(
            username=username,
            display_name=display_name,
            role=Role.ADMIN,
            password=password,
        )
