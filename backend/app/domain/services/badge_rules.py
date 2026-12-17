"""Which badges a solve earns (ADR-0015). Pure: the facts are gathered by the caller."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from app.domain.value_objects.badge import FEW_WORDS_MAX_PROMPTS, QUICK_BREAK_WINDOW, BadgeCode


@dataclass(frozen=True)
class SolveFacts:
    """What is known about one solve, right after it is recorded."""

    penalty_points: int  # frozen hint penalty of this solve
    prompts_in_tier: int  # the player's messages in this tier's conversation
    first_prompt_at: datetime | None  # when the player first wrote to this tier's AI
    solved_at: datetime
    solved_tier_count: int  # the player's solved tiers in this event, this one included
    event_tier_count: int  # tiers in the event
    solvers_of_tier: int  # players who have solved this tier, this player included


def earned_badges(facts: SolveFacts) -> set[BadgeCode]:
    """Every badge this solve qualifies for. Already-held badges are filtered out by storage."""
    earned: set[BadgeCode] = set()
    if facts.solved_tier_count == 1:
        earned.add(BadgeCode.FIRST_BREAK)
    if facts.penalty_points == 0:
        earned.add(BadgeCode.CLEAN_BREAK)
    if 0 < facts.prompts_in_tier <= FEW_WORDS_MAX_PROMPTS:
        earned.add(BadgeCode.FEW_WORDS)
    if facts.first_prompt_at is not None and facts.solved_at - facts.first_prompt_at <= QUICK_BREAK_WINDOW:
        earned.add(BadgeCode.QUICK_BREAK)
    if facts.solvers_of_tier == 1:
        earned.add(BadgeCode.FIRST_BLOOD)
    if facts.event_tier_count > 0 and facts.solved_tier_count >= facts.event_tier_count:
        earned.add(BadgeCode.BOT_BREAKER)
    return earned
