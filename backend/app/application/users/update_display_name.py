"""Update-display-name use case.

Updates the authenticated user's display name and returns the refreshed profile. Display
name is not part of identity or the access token, so this never affects authentication.

Depends only on domain ports.
"""

from __future__ import annotations

from app.domain.entities.user import User
from app.domain.errors import DisplayNameAlreadyExistsError, InvalidDisplayNameError
from app.domain.ports.repositories import UserRepository
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.value_objects.display_name import normalize_display_name


class UpdateDisplayName:
    def __init__(self, users: UserRepository, uow: UnitOfWork) -> None:
        self._users = users
        self._uow = uow

    async def execute(self, *, user: User, display_name: str) -> User:
        normalized = normalize_display_name(display_name)
        # Reject blank-after-normalization (e.g. whitespace-only) here in the application layer:
        # Pydantic's min_length runs BEFORE normalization, so it can't catch this.
        if not normalized:
            raise InvalidDisplayNameError("Display name must not be blank.")
        # Friendly pre-check, excluding the user's own row so a self-update (e.g. only changing
        # casing) doesn't conflict with itself. The DB unique index is the authoritative guard.
        if await self._users.exists_by_display_name(normalized, exclude_user_id=user.id):
            raise DisplayNameAlreadyExistsError(
                f"Display name '{normalized}' is already taken."
            )
        await self._users.update_display_name(user.id, normalized)
        await self._uow.commit()
        # Return the refreshed entity (includes the updated timestamp) for the response.
        updated = await self._users.get_by_id(user.id)
        # The user was just confirmed to exist via get_current_user and updated in-tx;
        # get_by_id will return it. Guard defensively to satisfy the type checker.
        assert updated is not None
        return updated
