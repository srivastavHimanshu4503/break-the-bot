"""List-visible-tiers use case (read-only, no commit).

Returns the tiers the current participant may see in the live event: those at or below
their current_unlocked_tier (hard sequential gating), each paired with its objective. The
delivery layer maps these to a PLAYER-FACING DTO that omits hidden tier configuration.
"""

from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID

from app.application.participation.errors import NoLiveEventError, NotEnrolledError
from app.domain.entities.objective import Objective
from app.domain.entities.tier import Tier
from app.domain.ports.competition import (
    EventRepository,
    ParticipationRepository,
    TierRepository,
)


@dataclass(frozen=True)
class VisibleTier:
    tier: Tier
    objective: Objective


class ListVisibleTiers:
    def __init__(
        self,
        events: EventRepository,
        participations: ParticipationRepository,
        tiers: TierRepository,
    ) -> None:
        self._events = events
        self._participations = participations
        self._tiers = tiers

    async def execute(self, *, user_id: UUID) -> list[VisibleTier]:
        event = await self._events.get_live()
        if event is None:
            raise NoLiveEventError("There is no live event.")

        participation = await self._participations.get_for_user_and_event(
            user_id, event.id
        )
        if participation is None:
            raise NotEnrolledError("You are not enrolled in the current event.")

        visible: list[VisibleTier] = []
        for tier in await self._tiers.get_by_event(event.id):
            if not participation.is_tier_unlocked(tier.order):
                continue  # gating: hide tiers above the unlocked one
            objective = await self._tiers.get_objective(tier.id)
            assert objective is not None  # every tier has one objective (MVP)
            visible.append(VisibleTier(tier=tier, objective=objective))
        return visible
