"""Get-tier-detail use case (participant, read-only).

Returns a single unlocked tier's player-facing detail: the objective plus every hint with
whether THIS participant has revealed it. Applies the same gating as ListVisibleTiers (the
tier must be at or below the participant's current_unlocked_tier). No commit (read-only).

Reuses the shared participant-experience errors.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.application.participation.errors import (
    NoLiveEventError,
    NotEnrolledError,
    TierLockedError,
    TierNotFoundError,
)
from app.domain.entities.hint import Hint
from app.domain.entities.objective import Objective
from app.domain.entities.tier import Tier
from app.domain.ports.competition import (
    EventRepository,
    HintRepository,
    HintRevealRepository,
    ParticipationRepository,
    TierRepository,
)
from uuid import UUID


@dataclass(frozen=True)
class HintState:
    hint: Hint
    revealed: bool


@dataclass(frozen=True)
class TierDetail:
    tier: Tier
    objective: Objective
    hints: list[HintState]


class GetTierDetail:
    def __init__(
        self,
        events: EventRepository,
        participations: ParticipationRepository,
        tiers: TierRepository,
        hints: HintRepository,
        reveals: HintRevealRepository,
    ) -> None:
        self._events = events
        self._participations = participations
        self._tiers = tiers
        self._hints = hints
        self._reveals = reveals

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

        revealed_ids = {
            r.hint_id for r in await self._reveals.list_for_participation(participation.id)
        }
        hint_states = [
            HintState(hint=hint, revealed=hint.id in revealed_ids)
            for hint in await self._hints.list_for_tier(tier.id)
        ]
        return TierDetail(tier=tier, objective=objective, hints=hint_states)
