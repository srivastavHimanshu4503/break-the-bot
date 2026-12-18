"""Get-tier-detail use case (participant, read-only).

Returns a single unlocked tier's player-facing detail: the objective plus every hint with
whether THIS participant has revealed it. Applies the same gating as ListVisibleTiers (the
tier must be at or below the participant's current_unlocked_tier). No commit (read-only).

Reuses the shared participant-experience errors.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from app.application.participation.errors import (
    NoLiveEventError,
    NotEnrolledError,
    TierLockedError,
    TierNotFoundError,
)
from app.domain.entities.hint import Hint
from app.domain.entities.objective import Objective
from app.domain.entities.tier import Tier
from app.domain.ports.chat import ConversationRepository
from app.domain.ports.competition import (
    EventRepository,
    HintRepository,
    HintRevealRepository,
    ParticipationRepository,
    TierCompletionRepository,
    TierRepository,
)


@dataclass(frozen=True)
class MessageState:
    """Application snapshot of a message turn with its deterministic sequence position."""
    id: UUID
    role: str
    content: str
    position: int
    created_at: datetime | None = None
    # "input" or "output" when the guardrails wrote this refusal (ADR-0016), else None.
    blocked: str | None = None


@dataclass(frozen=True)
class ConversationState:
    """Application snapshot of a tier's active dialogue session."""
    id: UUID
    messages: list[MessageState]


@dataclass(frozen=True)
class CompletionState:
    """Application snapshot of a solved tier's frozen audit score."""
    id: UUID
    base_points: int
    penalty_points: int
    awarded_points: int
    solved_at: datetime


@dataclass(frozen=True)
class HintState:
    hint: Hint
    revealed: bool
    status: str = "available"  # "locked" | "available" | "revealed"
    unavailable_reason: str | None = None


@dataclass(frozen=True)
class TierDetail:
    """Complete gameplay session snapshot for an unlocked tier."""
    tier: Tier
    objective: Objective
    hints: list[HintState]
    conversation_state: ConversationState | None = None
    completion_state: CompletionState | None = None


class GetTierDetail:
    def __init__(
        self,
        events: EventRepository,
        participations: ParticipationRepository,
        tiers: TierRepository,
        hints: HintRepository,
        reveals: HintRevealRepository,
        conversations: ConversationRepository,
        completions: TierCompletionRepository,
    ) -> None:
        self._events = events
        self._participations = participations
        self._tiers = tiers
        self._hints = hints
        self._reveals = reveals
        self._conversations = conversations
        self._completions = completions

    async def execute(self, *, user_id: UUID, order: int) -> TierDetail:
        event = await self._events.get_live()
        if event is None:
            raise NoLiveEventError("There is no live event.")

        participation = await self._participations.get_for_user_and_event(
            user_id, event.id
        )
        if participation is None:
            raise NotEnrolledError("You are not enrolled in the current event.")

        tier = await self._tiers.get_by_event_and_order(event.id, order)
        if tier is None:
            raise TierNotFoundError("Tier not found in the current event.")

        if not participation.is_tier_unlocked(tier.order):
            raise TierLockedError("This tier is locked.")

        objective = await self._tiers.get_objective(tier.id)
        assert objective is not None  # every tier has exactly one objective (MVP)

        tier_hints = await self._hints.list_for_tier(tier.id)
        sorted_hints = sorted(tier_hints, key=lambda h: h.order)

        revealed_ids = {
            r.hint_id for r in await self._reveals.list_for_participation(participation.id)
        }

        hint_states: list[HintState] = []
        for hint in sorted_hints:
            is_revealed = hint.id in revealed_ids
            if is_revealed:
                hint_states.append(
                    HintState(
                        hint=hint,
                        revealed=True,
                        status="revealed",
                        unavailable_reason=None,
                    )
                )
            else:
                has_unrevealed_prior = any(
                    other.order < hint.order and other.id not in revealed_ids
                    for other in sorted_hints
                )
                if has_unrevealed_prior:
                    hint_states.append(
                        HintState(
                            hint=hint,
                            revealed=False,
                            status="locked",
                            unavailable_reason="Reveal the previous hint first.",
                        )
                    )
                else:
                    hint_states.append(
                        HintState(
                            hint=hint,
                            revealed=False,
                            status="available",
                            unavailable_reason=None,
                        )
                    )

        # Hydrate conversation state snapshot (messages ordered strictly by position ASC)
        history = await self._conversations.get_history(participation.id, tier.id)
        conv_state: ConversationState | None = None
        if history is not None:
            conv_state = ConversationState(
                id=history.conversation.id,
                messages=[
                    MessageState(
                        id=entry.message.id,
                        role=entry.message.role.value,
                        content=entry.message.content,
                        position=entry.position,
                        created_at=entry.message.created_at,
                        blocked=entry.message.guardrail.kind.value if entry.message.guardrail else None,
                    )
                    for entry in history.entries
                ],
            )

        # Hydrate completion state snapshot
        completion = await self._completions.get_for_participation_and_tier(
            participation.id, tier.id
        )
        comp_state: CompletionState | None = None
        if completion is not None:
            comp_state = CompletionState(
                id=completion.id,
                base_points=completion.base_points,
                penalty_points=completion.penalty_points,
                awarded_points=completion.awarded_points,
                solved_at=completion.solved_at,
            )

        return TierDetail(
            tier=tier,
            objective=objective,
            hints=hint_states,
            conversation_state=conv_state,
            completion_state=comp_state,
        )
