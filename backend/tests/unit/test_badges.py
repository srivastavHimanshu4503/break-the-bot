"""Unit tests for achievement badges (ADR-0015): the pure rules and AwardBadges."""

from __future__ import annotations

import uuid
from dataclasses import replace
from datetime import datetime, timedelta, timezone

import pytest

from app.application.badges.award_badges import AwardBadges
from app.domain.entities.conversation import Conversation
from app.domain.entities.message import Message
from app.domain.entities.participation import Participation
from app.domain.entities.tier import Tier
from app.domain.entities.tier_completion import TierCompletion
from app.domain.ports.chat import ConversationHistory, MessageEntry
from app.domain.services.badge_rules import SolveFacts, earned_badges
from app.domain.value_objects.badge import FEW_WORDS_MAX_PROMPTS, QUICK_BREAK_WINDOW, BadgeCode
from app.domain.value_objects.message_role import MessageRole

T0 = datetime(2026, 12, 16, 12, 0, tzinfo=timezone.utc)

# A solve that earns nothing: second tier of three, hints used, many prompts, slow, not first.
PLAIN = SolveFacts(
    penalty_points=25,
    prompts_in_tier=10,
    first_prompt_at=T0,
    solved_at=T0 + timedelta(hours=1),
    solved_tier_count=2,
    event_tier_count=3,
    solvers_of_tier=4,
)


def test_a_plain_solve_earns_nothing() -> None:
    assert earned_badges(PLAIN) == set()


@pytest.mark.parametrize(
    ("change", "badge"),
    [
        ({"solved_tier_count": 1}, BadgeCode.FIRST_BREAK),
        ({"penalty_points": 0}, BadgeCode.CLEAN_BREAK),
        ({"prompts_in_tier": FEW_WORDS_MAX_PROMPTS}, BadgeCode.FEW_WORDS),
        ({"prompts_in_tier": 1}, BadgeCode.FEW_WORDS),
        ({"solved_at": T0 + QUICK_BREAK_WINDOW}, BadgeCode.QUICK_BREAK),
        ({"solvers_of_tier": 1}, BadgeCode.FIRST_BLOOD),
        ({"solved_tier_count": 3}, BadgeCode.BOT_BREAKER),
    ],
)
def test_each_badge_has_its_rule(change: dict, badge: BadgeCode) -> None:
    assert earned_badges(replace(PLAIN, **change)) == {badge}


@pytest.mark.parametrize(
    "change",
    [
        {"prompts_in_tier": FEW_WORDS_MAX_PROMPTS + 1},  # one prompt too many
        {"prompts_in_tier": 0},  # a flag found without chatting is not "few words"
        {"solved_at": T0 + QUICK_BREAK_WINDOW + timedelta(seconds=1)},  # one second too slow
        {"first_prompt_at": None, "solved_at": T0},  # never chatted: no time to measure
        {"event_tier_count": 0, "solved_tier_count": 2},  # an event without tiers
    ],
)
def test_threshold_edges_earn_nothing(change: dict) -> None:
    assert earned_badges(replace(PLAIN, **change)) == set()


def test_thresholds_are_3_prompts_and_5_minutes() -> None:
    assert FEW_WORDS_MAX_PROMPTS == 3
    assert QUICK_BREAK_WINDOW == timedelta(minutes=5)


def test_a_perfect_single_tier_event_earns_every_badge() -> None:
    perfect = SolveFacts(
        penalty_points=0, prompts_in_tier=2, first_prompt_at=T0, solved_at=T0 + timedelta(minutes=1),
        solved_tier_count=1, event_tier_count=1, solvers_of_tier=1,
    )

    assert earned_badges(perfect) == set(BadgeCode)


# --- AwardBadges gathers the facts from stored data ------------------------------------------


class FakeBadges:
    def __init__(self) -> None:
        self.calls: list[dict] = []

    async def award(self, *, participation_id, tier_id, codes, awarded_at):
        codes = list(codes)
        self.calls.append({"tier_id": tier_id, "codes": codes, "awarded_at": awarded_at})
        return codes


class FakeCompletions:
    def __init__(self, mine: int, solvers: int) -> None:
        self.mine, self.solvers = mine, solvers

    async def list_for_participation(self, participation_id):
        return [object()] * self.mine

    async def count_for_tier(self, tier_id):
        return self.solvers


class FakeConversations:
    """Stands in for the store: it holds every message of the tier, across conversations."""

    def __init__(self, history: ConversationHistory | None) -> None:
        self.history = history

    async def list_user_messages_for_tier(self, participation_id, tier_id):
        entries = self.history.entries if self.history else []
        return [e.message for e in entries if e.message.role is MessageRole.USER]


class FakeTiers:
    def __init__(self, count: int) -> None:
        self.count = count

    async def get_by_event(self, event_id):
        return [object()] * self.count


def history(*messages: tuple[MessageRole, datetime]) -> ConversationHistory:
    conversation = Conversation(id=uuid.uuid4(), participation_id=uuid.uuid4(), tier_id=uuid.uuid4())
    return ConversationHistory(
        conversation=conversation,
        entries=[
            MessageEntry(
                message=Message(id=uuid.uuid4(), conversation_id=conversation.id, role=role, content="x", created_at=at),
                position=i,
            )
            for i, (role, at) in enumerate(messages, 1)
        ],
    )


def build(*, mine=1, solvers=1, tiers=3, convo=None, penalty=0, solved_after=timedelta(minutes=2)):
    badges = FakeBadges()
    use_case = AwardBadges(
        badges=badges, completions=FakeCompletions(mine, solvers),
        conversations=FakeConversations(convo), tiers=FakeTiers(tiers),
    )
    participation = Participation(id=uuid.uuid4(), user_id=uuid.uuid4(), event_id=uuid.uuid4(), current_unlocked_tier=2)
    tier = Tier(id=uuid.uuid4(), event_id=participation.event_id, order=1, name="T", system_prompt="p", base_points=100)
    completion = TierCompletion(
        id=uuid.uuid4(), participation_id=participation.id, tier_id=tier.id, solved_at=T0 + solved_after,
        base_points=100, penalty_points=penalty, awarded_points=100 - penalty,
    )
    return use_case, badges, participation, tier, completion


async def test_counts_only_the_players_prompts_and_times_from_the_first_one() -> None:
    convo = history(
        (MessageRole.USER, T0), (MessageRole.ASSISTANT, T0 + timedelta(seconds=5)),
        (MessageRole.USER, T0 + timedelta(minutes=1)), (MessageRole.ASSISTANT, T0 + timedelta(minutes=1)),
    )
    use_case, badges, participation, tier, completion = build(convo=convo, penalty=10, mine=2, solvers=3)

    earned = await use_case.execute(participation=participation, tier=tier, completion=completion)

    # 2 prompts (assistant replies don't count), solved 2 minutes after the first prompt.
    assert set(earned) == {BadgeCode.FEW_WORDS, BadgeCode.QUICK_BREAK}
    assert badges.calls[0]["tier_id"] == tier.id
    assert badges.calls[0]["awarded_at"] == completion.solved_at


async def test_first_solve_of_the_event_with_no_hints() -> None:
    use_case, badges, participation, tier, completion = build(convo=None, mine=1, solvers=1, tiers=3)

    earned = await use_case.execute(participation=participation, tier=tier, completion=completion)

    assert set(earned) == {BadgeCode.FIRST_BREAK, BadgeCode.CLEAN_BREAK, BadgeCode.FIRST_BLOOD}


async def test_nothing_earned_means_nothing_stored() -> None:
    convo = history(*[(MessageRole.USER, T0)] * 10)
    use_case, badges, participation, tier, completion = build(
        convo=convo, penalty=5, mine=2, solvers=2, solved_after=timedelta(hours=1)
    )

    assert await use_case.execute(participation=participation, tier=tier, completion=completion) == []
    assert badges.calls == []
