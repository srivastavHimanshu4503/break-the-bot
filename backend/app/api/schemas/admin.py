"""Admin request/response schemas."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.api.schemas.events import EventResponse
from app.api.schemas.tiers import HintAdminResponse, TierAdminResponse
from app.api.schemas.users import ProfileResponse


class CreateParticipantRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    display_name: str | None = Field(default=None, max_length=100)


class CreatedUserResponse(BaseModel):
    """Returned once on creation; carries the one-time password for distribution."""

    user: ProfileResponse
    one_time_password: str


class AdminTierSummary(BaseModel):
    """A tier with its full admin config plus all of its hints (authoring verification)."""

    tier: TierAdminResponse
    hints: list[HintAdminResponse]


class AdminEventSummaryResponse(BaseModel):
    """Full authored picture of an event: the event plus every tier, objective, and hint."""

    event: EventResponse
    tiers: list[AdminTierSummary]
