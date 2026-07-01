"""Update-display-name use case.

Updates the authenticated user's display name and returns the refreshed profile. Display
name is not part of identity or the access token, so this never affects authentication.

Depends only on domain ports.
"""

from __future__ import annotations

from app.domain.entities.user import User
from app.domain.ports.repositories import UserRepository
from app.domain.ports.unit_of_work import UnitOfWork


class UpdateDisplayName:
    def __init__(self, users: UserRepository, uow: UnitOfWork) -> None:
        self._users = users
        self._uow = uow

    async def execute(self, *, user: User, display_name: str) -> User:
        await self._users.update_display_name(user.id, display_name)
        await self._uow.commit()
        # Return the refreshed entity (includes the updated timestamp) for the response.
        updated = await self._users.get_by_id(user.id)
        # The user was just confirmed to exist via get_current_user and updated in-tx;
        # get_by_id will return it. Guard defensively to satisfy the type checker.
        assert updated is not None
        return updated
