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
    must_change_password: bool

    @classmethod
    def from_entity(cls, user: User) -> "ProfileResponse":
        return cls(
            id=user.id,
            username=user.username,
            display_name=user.display_name,
            role=user.role,
            status=user.status,
            must_change_password=user.must_change_password,
        )


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class UpdateDisplayNameRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=100)


class MessageResponse(BaseModel):
    detail: str
