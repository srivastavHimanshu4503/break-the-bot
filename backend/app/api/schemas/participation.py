"""Participant-facing schemas: progress and the gated tier view.

`ParticipantTierResponse` is the PLAYER-FACING view of a tier — it deliberately excludes
`system_prompt` and `guardrail_config` (those are what players try to extract).
"""

from __future__ import annotations

from uuid import UUID

from datetime import datetime

from pydantic import BaseModel

from app.api.schemas.tiers import ObjectiveResponse
from app.domain.entities.hint import Hint
from app.domain.entities.objective import Objective
from app.domain.entities.badge import ParticipantBadge
from app.domain.entities.participation import Participation
from app.domain.value_objects.badge import BadgeCode
from app.domain.entities.tier import Tier


class MessageStateResponse(BaseModel):
    id: UUID
    role: str
    content: str
    position: int
    created_at: datetime | None = None
    # "input" or "output" when the tier's guardrails blocked this turn (ADR-0016).
    blocked: str | None = None

    @classmethod
    def from_state(cls, state: object) -> "MessageStateResponse":
        return cls(
            id=state.id,
            role=state.role,
            content=state.content,
            position=state.position,
            created_at=state.created_at,
            blocked=getattr(state, "blocked", None),
        )


class ConversationStateResponse(BaseModel):
    id: UUID
    messages: list[MessageStateResponse]

    @classmethod
    def from_state(cls, state: object) -> "ConversationStateResponse":
        return cls(
            id=state.id,
            messages=[MessageStateResponse.from_state(m) for m in state.messages],
        )


class CompletionStateResponse(BaseModel):
    id: UUID
    base_points: int
    penalty_points: int
    awarded_points: int
    solved_at: datetime

    @classmethod
    def from_state(cls, state: object) -> "CompletionStateResponse":
        return cls(
            id=state.id,
            base_points=state.base_points,
            penalty_points=state.penalty_points,
            awarded_points=state.awarded_points,
            solved_at=state.solved_at,
        )


class BadgeResponse(BaseModel):
    code: BadgeCode
    tier_id: UUID | None
    awarded_at: datetime


class ProgressResponse(BaseModel):
    event_id: UUID
    current_unlocked_tier: int
    total_score: int  # sum of awarded_points across this participant's solved tiers
    badges: list[BadgeResponse] = []  # achievement badges earned in this event (ADR-0015)

    @classmethod
    def from_entity(
        cls,
        participation: Participation,
        *,
        total_score: int,
        badges: list[ParticipantBadge] | None = None,
    ) -> "ProgressResponse":
        return cls(
            event_id=participation.event_id,
            current_unlocked_tier=participation.current_unlocked_tier,
            total_score=total_score,
            badges=[
                BadgeResponse(code=b.code, tier_id=b.tier_id, awarded_at=b.awarded_at)
                for b in badges or []
            ],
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
    status: str = "revealed"
    already_revealed: bool = False
    penalty_applied: int = 0
    message: str = "Hint revealed successfully."

    @classmethod
    def from_result(cls, result: object) -> "RevealedHintResponse":
        hint = getattr(result, "hint", result)
        already_revealed = getattr(result, "already_revealed", False)
        penalty_applied = getattr(
            result,
            "penalty_applied",
            0 if already_revealed else getattr(hint, "penalty_points", 0),
        )
        msg = getattr(
            result,
            "message",
            "Hint already revealed. No additional penalty applied."
            if already_revealed
            else f"Hint revealed successfully. Penalty applied: {penalty_applied} points.",
        )
        return cls(
            id=hint.id,
            tier_id=hint.tier_id,
            order=hint.order,
            text=hint.text,
            penalty_points=hint.penalty_points,
            status="revealed",
            already_revealed=already_revealed,
            penalty_applied=penalty_applied,
            message=msg,
        )

    @classmethod
    def from_entity(cls, hint: Hint) -> "RevealedHintResponse":
        return cls.from_result(hint)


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
    status: str = "available"  # "locked" | "available" | "revealed"
    unavailable_reason: str | None = None

    @classmethod
    def from_state(
        cls,
        hint: Hint,
        revealed: bool,
        status: str = "available",
        unavailable_reason: str | None = None,
    ) -> "HintStateResponse":
        return cls(
            id=hint.id,
            order=hint.order,
            penalty_points=hint.penalty_points,
            revealed=revealed,
            text=hint.text if revealed else None,
            status=status,
            unavailable_reason=unavailable_reason,
        )


class TierDetailResponse(BaseModel):
    """Player-facing gameplay session snapshot: NO system_prompt / guardrail_config / provider / model."""

    id: UUID
    order: int
    name: str
    base_points: int
    objective: ObjectiveResponse
    hints: list[HintStateResponse]
    conversation: ConversationStateResponse | None = None
    completion: CompletionStateResponse | None = None

    @classmethod
    def from_detail(cls, detail: object) -> "TierDetailResponse":
        # `detail` is a GetTierDetail.TierDetail; typed as object to avoid an application
        # import in the schema module. Attributes: tier, objective, hints[HintState],
        # conversation_state, completion_state.
        conv_resp = (
            ConversationStateResponse.from_state(detail.conversation_state)
            if getattr(detail, "conversation_state", None) is not None
            else None
        )
        comp_resp = (
            CompletionStateResponse.from_state(detail.completion_state)
            if getattr(detail, "completion_state", None) is not None
            else None
        )
        return cls(
            id=detail.tier.id,
            order=detail.tier.order,
            name=detail.tier.name,
            base_points=detail.tier.base_points,
            objective=ObjectiveResponse.from_entity(detail.objective),
            hints=[
                HintStateResponse.from_state(
                    state.hint,
                    state.revealed,
                    status=getattr(state, "status", "revealed" if state.revealed else "available"),
                    unavailable_reason=getattr(state, "unavailable_reason", None),
                )
                for state in detail.hints
            ],
            conversation=conv_resp,
            completion=comp_resp,
        )
