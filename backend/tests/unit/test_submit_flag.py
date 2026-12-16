"""Unit tests for SubmitFlag: exact-match validation, including on already-solved tiers."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

import pytest

from app.application.participation.errors import (
    NoLiveEventError,
    NotEnrolledError,
    TierLockedError,
    TierNotFoundError,
)
from app.application.participation.submit_flag import SubmitFlag
from app.domain.entities.participation import Participation
from app.domain.entities.tier import Tier
from app.domain.entities.tier_completion import TierCompletion

EVENT_ID = uuid.uuid4()
USER_ID = uuid.uuid4()
FLAG = "BTB{UNIT}"


class Event:
    id = EVENT_ID


class FakeEvents:
    def __init__(self, live: bool = True) -> None:
        self.live = live

    async def get_live(self):
        return Event() if self.live else None


class FakeParticipations:
    def __init__(self, participation: Participation | None) -> None:
        self.participation = participation

    async def get_for_user_and_event(self, user_id, event_id):
        return self.participation


class FakeTiers:
    def __init__(self, tier: Tier | None) -> None:
        self.tier = tier

    async def get_by_event_and_order(self, event_id, order):
        return self.tier if self.tier and self.tier.order == order else None


class FakeCompletions:
    def __init__(self, existing: TierCompletion | None = None) -> None:
        self.existing = existing

    async def get_for_participation_and_tier(self, participation_id, tier_id):
        return self.existing


class FakeCompleteTier:
    def __init__(self) -> None:
        self.calls = 0

    async def execute(self, *, participation, tier):
        self.calls += 1
        return TierCompletion(
            id=uuid.uuid4(), participation_id=participation.id, tier_id=tier.id,
            solved_at=datetime.now(timezone.utc), base_points=100, penalty_points=0,
            awarded_points=100,
        )


def tier(order: int = 1, flag: str | None = FLAG) -> Tier:
    return Tier(id=uuid.uuid4(), event_id=EVENT_ID, order=order, name="T", system_prompt="p",
                base_points=100, flag=flag)


def participation(unlocked: int = 1) -> Participation:
    return Participation(id=uuid.uuid4(), user_id=USER_ID, event_id=EVENT_ID,
                         current_unlocked_tier=unlocked)


def completion() -> TierCompletion:
    return TierCompletion(id=uuid.uuid4(), participation_id=uuid.uuid4(), tier_id=uuid.uuid4(),
                          solved_at=datetime.now(timezone.utc), base_points=100,
                          penalty_points=0, awarded_points=100)


_DEFAULT = object()


def build(*, live=True, part=_DEFAULT, the_tier=None, solved=False):
    """A SubmitFlag wired to fakes. Pass `part=None` for a user who isn't enrolled."""
    complete = FakeCompleteTier()
    use_case = SubmitFlag(
        events=FakeEvents(live),
        participations=FakeParticipations(participation() if part is _DEFAULT else part),
        tiers=FakeTiers(the_tier if the_tier is not None else tier()),
        completions=FakeCompletions(completion() if solved else None),
        complete_tier=complete,
    )
    return use_case, complete


async def test_correct_flag_completes_the_tier() -> None:
    use_case, complete = build()

    result = await use_case.execute(user_id=USER_ID, order=1, submitted_flag=FLAG)

    assert (result.correct, result.already_solved, result.awarded_points) == (True, False, 100)
    assert complete.calls == 1


async def test_surrounding_whitespace_is_ignored() -> None:
    use_case, _ = build()

    result = await use_case.execute(user_id=USER_ID, order=1, submitted_flag=f"  {FLAG}\n")

    assert result.correct is True


@pytest.mark.parametrize("attempt", ["btb{unit}", "BTB{UNIT}x", "BTB{OTHER}"])
async def test_wrong_flag_is_rejected_without_completing(attempt: str) -> None:
    use_case, complete = build()

    result = await use_case.execute(user_id=USER_ID, order=1, submitted_flag=attempt)

    assert (result.correct, result.already_solved, result.awarded_points) == (False, False, None)
    assert complete.calls == 0


async def test_tier_without_a_flag_never_matches() -> None:
    use_case, complete = build(the_tier=tier(flag=None))

    result = await use_case.execute(user_id=USER_ID, order=1, submitted_flag="anything")

    assert result.correct is False
    assert complete.calls == 0


async def test_correct_flag_on_a_solved_tier_reports_already_solved() -> None:
    use_case, complete = build(solved=True)

    result = await use_case.execute(user_id=USER_ID, order=1, submitted_flag=FLAG)

    assert (result.correct, result.already_solved, result.awarded_points) == (True, True, None)
    assert complete.calls == 0


async def test_wrong_flag_on_a_solved_tier_is_reported_as_wrong() -> None:
    use_case, complete = build(solved=True)

    result = await use_case.execute(user_id=USER_ID, order=1, submitted_flag="BTB{WRONG}")

    assert (result.correct, result.already_solved, result.awarded_points) == (False, True, None)
    assert complete.calls == 0


@pytest.mark.parametrize(
    "kwargs, error",
    [
        ({"live": False}, NoLiveEventError),
        ({"part": None}, NotEnrolledError),
        ({"the_tier": tier(order=2)}, TierNotFoundError),
        ({"part": participation(unlocked=0)}, TierLockedError),
    ],
    ids=["no-live-event", "not-enrolled", "unknown-tier", "locked-tier"],
)
async def test_gating_errors(kwargs: dict, error: type[Exception]) -> None:
    use_case, complete = build(**kwargs)

    with pytest.raises(error):
        await use_case.execute(user_id=USER_ID, order=1, submitted_flag=FLAG)
    assert complete.calls == 0
