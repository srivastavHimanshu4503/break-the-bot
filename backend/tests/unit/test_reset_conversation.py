"""Unit tests for ResetConversation (ADR-0002 amendment): gating, solved tiers, archiving."""

from __future__ import annotations

import uuid

import pytest

from app.application.chat.reset_conversation import ResetConversation, TierAlreadySolvedError
from app.application.participation.errors import (
    NoLiveEventError,
    NotEnrolledError,
    TierLockedError,
    TierNotFoundError,
)
from app.domain.entities.participation import Participation
from app.domain.entities.tier import Tier

EVENT_ID = uuid.uuid4()
USER_ID = uuid.uuid4()


class Event:
    id = EVENT_ID


class FakeEvents:
    def __init__(self, live: bool) -> None:
        self.live = live

    async def get_live(self):
        return Event() if self.live else None


class FakeParticipations:
    def __init__(self, participation) -> None:
        self.participation = participation

    async def get_for_user_and_event(self, user_id, event_id):
        return self.participation


class FakeTiers:
    def __init__(self, tier) -> None:
        self.tier = tier

    async def get_by_event_and_order(self, event_id, order):
        return self.tier if self.tier and self.tier.order == order else None


class FakeCompletions:
    def __init__(self, solved: bool) -> None:
        self.solved = solved

    async def get_for_participation_and_tier(self, participation_id, tier_id):
        return object() if self.solved else None


class FakeConversations:
    def __init__(self, has_active: bool) -> None:
        self.has_active = has_active
        self.archived: list[tuple] = []

    async def archive_active(self, participation_id, tier_id):
        self.archived.append((participation_id, tier_id))
        return self.has_active


class FakeUoW:
    def __init__(self) -> None:
        self.commits = 0

    async def commit(self) -> None:
        self.commits += 1


def build(*, live=True, enrolled=True, unlocked=2, tier_order=1, solved=False, has_active=True):
    participation = (
        Participation(id=uuid.uuid4(), user_id=USER_ID, event_id=EVENT_ID, current_unlocked_tier=unlocked)
        if enrolled else None
    )
    tier = Tier(id=uuid.uuid4(), event_id=EVENT_ID, order=tier_order, name="T", system_prompt="p", base_points=100)
    conversations, uow = FakeConversations(has_active), FakeUoW()
    use_case = ResetConversation(
        events=FakeEvents(live), participations=FakeParticipations(participation), tiers=FakeTiers(tier),
        completions=FakeCompletions(solved), conversations=conversations, uow=uow,
    )
    return use_case, conversations, uow, participation, tier


async def test_archives_the_active_conversation_and_commits() -> None:
    use_case, conversations, uow, participation, tier = build()

    assert await use_case.execute(user_id=USER_ID, order=1) is True
    assert conversations.archived == [(participation.id, tier.id)]
    assert uow.commits == 1


async def test_no_conversation_yet_is_a_no_op() -> None:
    use_case, conversations, uow, *_ = build(has_active=False)

    assert await use_case.execute(user_id=USER_ID, order=1) is False
    assert uow.commits == 1


@pytest.mark.parametrize(
    ("kwargs", "order", "error"),
    [
        ({"live": False}, 1, NoLiveEventError),
        ({"enrolled": False}, 1, NotEnrolledError),
        ({}, 9, TierNotFoundError),
        ({"tier_order": 3, "unlocked": 2}, 3, TierLockedError),
        ({"solved": True}, 1, TierAlreadySolvedError),
    ],
)
async def test_refuses_what_chat_refuses_and_solved_tiers(kwargs: dict, order: int, error: type[Exception]) -> None:
    use_case, conversations, uow, *_ = build(**kwargs)

    with pytest.raises(error):
        await use_case.execute(user_id=USER_ID, order=order)
    assert conversations.archived == []
    assert uow.commits == 0
