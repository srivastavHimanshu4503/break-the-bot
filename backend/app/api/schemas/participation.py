"""Participant-facing schemas: progress and the gated tier view.

`ParticipantTierResponse` is the PLAYER-FACING view of a tier — it deliberately excludes
`system_prompt` and `guardrail_config` (those are what players try to extract).
"""

from __future__ import annotations

from uuid import UUID

from pydantic import BaseModel

from app.api.schemas.tiers import ObjectiveResponse
from app.domain.entities.hint import Hint
from app.domain.entities.objective import Objective
from app.domain.entities.participation import Participation
from app.domain.entities.tier import Tier


class ProgressResponse(BaseModel):
    event_id: UUID
    current_unlocked_tier: int
    total_score: int  # sum of awarded_points across this participant's solved tiers

    @classmethod
    def from_entity(
        cls, participation: Participation, *, total_score: int
    ) -> "ProgressResponse":
        return cls(
            event_id=participation.event_id,
            current_unlocked_tier=participation.current_unlocked_tier,
            total_score=total_score,
        )


class ParticipantTierResponse(BaseModel):
    id: UUID
    order: int
    name: str
    base_points: int
    objective: ObjectiveResponse

    @classmethod
    def from_entities(cls, tier: Tier, objective: Objective) -> "ParticipantTierResponse":
        return cls(
            id=tier.id,
            order=tier.order,
            name=tier.name,
            base_points=tier.base_points,
            objective=ObjectiveResponse.from_entity(objective),
        )


class RevealedHintResponse(BaseModel):
    id: UUID
    tier_id: UUID
    order: int
    text: str
    penalty_points: int

    @classmethod
    def from_entity(cls, hint: Hint) -> "RevealedHintResponse":
        return cls(
            id=hint.id,
            tier_id=hint.tier_id,
            order=hint.order,
            text=hint.text,
            penalty_points=hint.penalty_points,
        )


class HintStateResponse(BaseModel):
    """A hint as seen by a participant on the tier-detail view.

    `text` is populated ONLY when the participant has revealed the hint; otherwise it is
    null, so unrevealed hint text is never disclosed for free.
    """

    id: UUID
    order: int
    penalty_points: int
    revealed: bool
    text: str | None

    @classmethod
    def from_state(cls, hint: Hint, revealed: bool) -> "HintStateResponse":
        return cls(
            id=hint.id,
            order=hint.order,
            penalty_points=hint.penalty_points,
            revealed=revealed,
            text=hint.text if revealed else None,
        )


class TierDetailResponse(BaseModel):
    """Player-facing tier detail: NO system_prompt / guardrail_config / provider / model."""

    id: UUID
    order: int
    name: str
    base_points: int
    objective: ObjectiveResponse
    hints: list[HintStateResponse]

    @classmethod
    def from_detail(cls, detail: object) -> "TierDetailResponse":
        # `detail` is a GetTierDetail.TierDetail; typed as object to avoid an application
        # import in the schema module. Attributes: tier, objective, hints[HintState].
        return cls(
            id=detail.tier.id,
            order=detail.tier.order,
            name=detail.tier.name,
            base_points=detail.tier.base_points,
            objective=ObjectiveResponse.from_entity(detail.objective),
            hints=[
                HintStateResponse.from_state(state.hint, state.revealed)
                for state in detail.hints
            ],
        )
