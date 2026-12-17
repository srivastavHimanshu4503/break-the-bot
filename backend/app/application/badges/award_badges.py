"""AwardBadges: decide and store the badges a solve earns (ADR-0015).

Called by CompleteTier after the completion is recorded and before its single commit, so a
solve and its badges are saved together. Gathers the facts from stored data only (the
completion, the tier's conversation, the event's tiers and other completions) and applies the
pure rules in `badge_rules`. Does not commit.
"""

from __future__ import annotations

from app.domain.entities.participation import Participation
from app.domain.entities.tier import Tier
from app.domain.entities.tier_completion import TierCompletion
from app.domain.ports.badges import BadgeRepository
from app.domain.ports.chat import ConversationRepository
from app.domain.ports.competition import TierCompletionRepository, TierRepository
from app.domain.services.badge_rules import SolveFacts, earned_badges
from app.domain.value_objects.badge import BadgeCode
from app.domain.value_objects.message_role import MessageRole


class AwardBadges:
    def __init__(
        self,
        badges: BadgeRepository,
        completions: TierCompletionRepository,
        conversations: ConversationRepository,
        tiers: TierRepository,
    ) -> None:
        self._badges = badges
        self._completions = completions
        self._conversations = conversations
        self._tiers = tiers

    async def execute(
        self, *, participation: Participation, tier: Tier, completion: TierCompletion
    ) -> list[BadgeCode]:
        history = await self._conversations.get_history(participation.id, tier.id)
        prompts = [
            entry.message for entry in (history.entries if history else [])
            if entry.message.role is MessageRole.USER
        ]
        prompt_times = [m.created_at for m in prompts if m.created_at is not None]

        facts = SolveFacts(
            penalty_points=completion.penalty_points,
            prompts_in_tier=len(prompts),
            first_prompt_at=min(prompt_times) if prompt_times else None,
            solved_at=completion.solved_at,
            solved_tier_count=len(await self._completions.list_for_participation(participation.id)),
            event_tier_count=len(await self._tiers.get_by_event(participation.event_id)),
            solvers_of_tier=await self._completions.count_for_tier(tier.id),
        )
        codes = earned_badges(facts)
        if not codes:
            return []
        return await self._badges.award(
            participation_id=participation.id,
            tier_id=tier.id,
            codes=sorted(codes),
            awarded_at=completion.solved_at,
        )
