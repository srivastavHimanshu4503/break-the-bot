"""Tier request/response schemas.

`TierAdminResponse` is the ADMIN view — it includes the full tier configuration
(system_prompt, guardrail_config). A participant-facing tier schema (player-facing fields
only) is introduced in a later phase.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.entities.hint import Hint
from app.domain.entities.objective import Objective
from app.domain.entities.tier import Tier


class AddHintRequest(BaseModel):
    order: int = Field(ge=1)
    text: str = Field(min_length=1)
    penalty_points: int = Field(default=0, ge=0)


class HintAdminResponse(BaseModel):
    id: UUID
    tier_id: UUID
    order: int
    text: str
    penalty_points: int

    @classmethod
    def from_entity(cls, hint: Hint) -> "HintAdminResponse":
        return cls(
            id=hint.id,
            tier_id=hint.tier_id,
            order=hint.order,
            text=hint.text,
            penalty_points=hint.penalty_points,
        )


class AddTierRequest(BaseModel):
    order: int = Field(ge=1)
    name: str = Field(min_length=1, max_length=100)
    system_prompt: str = Field(min_length=1)
    guardrail_config: dict[str, Any] = Field(default_factory=dict)
    provider: str | None = Field(default=None, max_length=100)
    model: str | None = Field(default=None, max_length=100)
    base_points: int = Field(default=0, ge=0)
    objective_title: str = Field(min_length=1, max_length=200)
    objective_description: str = Field(min_length=1)


class ObjectiveResponse(BaseModel):
    id: UUID
    tier_id: UUID
    title: str
    description: str

    @classmethod
    def from_entity(cls, objective: Objective) -> "ObjectiveResponse":
        return cls(
            id=objective.id,
            tier_id=objective.tier_id,
            title=objective.title,
            description=objective.description,
        )


class TierAdminResponse(BaseModel):
    id: UUID
    event_id: UUID
    order: int
    name: str
    system_prompt: str
    guardrail_config: dict[str, Any]
    provider: str | None
    model: str | None
    base_points: int
    objective: ObjectiveResponse

    @classmethod
    def from_entities(cls, tier: Tier, objective: Objective) -> "TierAdminResponse":
        return cls(
            id=tier.id,
            event_id=tier.event_id,
            order=tier.order,
            name=tier.name,
            system_prompt=tier.system_prompt,
            guardrail_config=tier.guardrail_config,
            provider=tier.provider,
            model=tier.model,
            base_points=tier.base_points,
            objective=ObjectiveResponse.from_entity(objective),
        )
