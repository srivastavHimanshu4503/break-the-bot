"""User self-service request/response schemas."""

from __future__ import annotations

from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.entities.user import User
from app.domain.value_objects.account_status import AccountStatus
from app.domain.value_objects.role import Role


class ProfileResponse(BaseModel):
    id: UUID
    username: str
    display_name: str
    role: Role
    status: AccountStatus

    @classmethod
    def from_entity(cls, user: User) -> "ProfileResponse":
        return cls(
            id=user.id,
            username=user.username,
            display_name=user.display_name,
            role=user.role,
            status=user.status,
        )


class UpdateDisplayNameRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=100)
