"""ResetConversation: start a fresh conversation with a tier (ADR-0002 amendment).

Archives the player's active conversation for the tier, so the next message starts a new one
and the AI sees only the tier's system prompt and that message. The archived conversation and
its messages stay stored for audit (ADR-0005). Hints, score and progress are untouched, and
the chat cooldown and rate limit are per player, so a reset does not let anyone chat faster.

Same gating as chat (live event, enrolled, tier unlocked), and a solved tier cannot be reset:
its conversation is the record of the solve. Resetting with no conversation yet is a no-op.
"""

from __future__ import annotations

from uuid import UUID

from app.application.participation.errors import (
    NoLiveEventError,
    NotEnrolledError,
    TierLockedError,
    TierNotFoundError,
)
from app.domain.ports.chat import ConversationRepository
from app.domain.ports.competition import (
    EventRepository,
    ParticipationRepository,
    TierCompletionRepository,
    TierRepository,
)
from app.domain.ports.unit_of_work import UnitOfWork


class TierAlreadySolvedError(Exception):
    pass


class ResetConversation:
    def __init__(
        self,
        events: EventRepository,
        participations: ParticipationRepository,
        tiers: TierRepository,
        completions: TierCompletionRepository,
        conversations: ConversationRepository,
        uow: UnitOfWork,
    ) -> None:
        self._events = events
        self._participations = participations
        self._tiers = tiers
        self._completions = completions
        self._conversations = conversations
        self._uow = uow

    async def execute(self, *, user_id: UUID, order: int) -> bool:
        """Archive the active conversation; returns whether there was one."""
        event = await self._events.get_live()
        if event is None:
            raise NoLiveEventError("There is no live event.")
        participation = await self._participations.get_for_user_and_event(user_id, event.id)
        if participation is None:
            raise NotEnrolledError("You are not enrolled in the current event.")
        tier = await self._tiers.get_by_event_and_order(event.id, order)
        if tier is None:
            raise TierNotFoundError("Tier not found in the current event.")
        if not participation.is_tier_unlocked(tier.order):
            raise TierLockedError("This tier is locked.")
        if await self._completions.get_for_participation_and_tier(participation.id, tier.id):
            raise TierAlreadySolvedError("This tier is already solved.")

        archived = await self._conversations.archive_active(participation.id, tier.id)
        await self._uow.commit()
        return archived
