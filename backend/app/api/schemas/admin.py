"""Admin request/response schemas."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.api.schemas.users import ProfileResponse


class CreateParticipantRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    display_name: str | None = Field(default=None, max_length=100)


class CreatedUserResponse(BaseModel):
    """Returned once on creation; carries the one-time password for distribution."""

    user: ProfileResponse
    one_time_password: str
