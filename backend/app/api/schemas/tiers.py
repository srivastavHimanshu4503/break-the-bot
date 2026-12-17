"""Tier request/response schemas.

`TierAdminResponse` is the ADMIN view — it includes the full tier configuration
(system_prompt, guardrail_config). A participant-facing tier schema (player-facing fields
only) is introduced in a later phase.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from app.api.schemas.guardrails import GuardrailSettings
from app.domain.entities.hint import Hint
from app.domain.entities.objective import Objective
from app.domain.entities.tier import Tier
from app.domain.value_objects.solve_strategy import SolveStrategy


class AddHintRequest(BaseModel):
    order: int = Field(ge=1)
    text: str = Field(min_length=1)
    penalty_points: int = Field(default=0, ge=0)


class UpdateHintRequest(BaseModel):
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


class TierFieldsBase(BaseModel):
    """The editable fields shared by creating and updating a tier, with their validation.

    `AddTierRequest` extends this with `order`; `UpdateTierRequest` is this base as-is. Keeping
    the fields and rules here means the validation is defined once and applies to both."""

    name: str = Field(min_length=1, max_length=100)
    objective_title: str = Field(min_length=1, max_length=200)
    objective_description: str = Field(min_length=1)
    system_prompt: str = Field(min_length=1)
    # Per-tier guardrails (ADR-0016), validated strictly; stored via `to_stored()`.
    guardrail_config: GuardrailSettings = Field(default_factory=GuardrailSettings)
    provider: str | None = Field(default=None, max_length=100)
    model: str | None = Field(default=None, max_length=100)
    base_points: int = Field(default=0, ge=0)
    # How the tier is solved (ADR-0011). V1 supports only SUBMIT_FLAG.
    solve_strategy: SolveStrategy = SolveStrategy.SUBMIT_FLAG
    # Secret answer for SUBMIT_FLAG tiers (e.g. "BTB{OPEN_SESAME_7742}"). Server-side only;
    # never returned to participants.
    flag: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def _require_flag_for_submit_flag(self) -> "TierFieldsBase":
        # Since SUBMIT_FLAG is the only solve strategy, a tier is unsolvable without a flag, so
        # the flag must not be empty/whitespace. Defined once here → enforced for create + update.
        if self.solve_strategy == SolveStrategy.SUBMIT_FLAG and (
            self.flag is None or not self.flag.strip()
        ):
            raise ValueError("A flag is required for SUBMIT_FLAG tiers.")
        return self


class AddTierRequest(TierFieldsBase):
    order: int = Field(ge=1)


class UpdateTierRequest(TierFieldsBase):
    pass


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
    # Admin-only view: the solve strategy and the stored flag are returned here (this endpoint
    # is behind require_admin) so an admin can confirm what they configured.
    solve_strategy: SolveStrategy
    flag: str | None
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
            solve_strategy=tier.solve_strategy,
            flag=tier.flag,
            objective=ObjectiveResponse.from_entity(objective),
        )
