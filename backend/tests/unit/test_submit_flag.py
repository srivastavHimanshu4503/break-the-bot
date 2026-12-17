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
from app.domain.entities.badge import ParticipantBadge
from app.domain.entities.tier_completion import TierCompletion
from app.domain.value_objects.badge import BadgeCode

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


class FakeBadges:
    """Holds badges; those earned by FakeCompleteTier are tied to the solved tier."""

    def __init__(self) -> None:
        self.held: list[ParticipantBadge] = []

    async def list_for_participation(self, participation_id):
        return [b for b in self.held if b.participation_id == participation_id]


class FakeCompleteTier:
    def __init__(self, badges: FakeBadges | None = None, earns: tuple[BadgeCode, ...] = ()) -> None:
        self.calls = 0
        self.badges = badges
        self.earns = earns

    async def execute(self, *, participation, tier):
        self.calls += 1
        for code in self.earns:
            self.badges.held.append(ParticipantBadge(
                id=uuid.uuid4(), participation_id=participation.id, code=code, tier_id=tier.id,
                awarded_at=datetime.now(timezone.utc),
            ))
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


def build(*, live=True, part=_DEFAULT, the_tier=None, solved=False, earns=(), badges=None):
    """A SubmitFlag wired to fakes. Pass `part=None` for a user who isn't enrolled."""
    badges = badges or FakeBadges()
    complete = FakeCompleteTier(badges, earns)
    use_case = SubmitFlag(
        events=FakeEvents(live),
        participations=FakeParticipations(participation() if part is _DEFAULT else part),
        tiers=FakeTiers(the_tier if the_tier is not None else tier()),
        completions=FakeCompletions(completion() if solved else None),
        complete_tier=complete,
        badges=badges,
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


async def test_a_correct_flag_reports_the_badges_this_solve_earned() -> None:
    use_case, _ = build(earns=(BadgeCode.FIRST_BREAK, BadgeCode.CLEAN_BREAK))

    result = await use_case.execute(user_id=USER_ID, order=1, submitted_flag=FLAG)

    assert result.correct is True
    assert set(result.badges_awarded) == {BadgeCode.FIRST_BREAK, BadgeCode.CLEAN_BREAK}


async def test_badges_from_earlier_tiers_are_not_reported_again() -> None:
    badges = FakeBadges()
    the_part = participation()
    badges.held.append(ParticipantBadge(
        id=uuid.uuid4(), participation_id=the_part.id, code=BadgeCode.FIRST_BREAK,
        tier_id=uuid.uuid4(), awarded_at=datetime.now(timezone.utc),
    ))
    use_case, _ = build(part=the_part, badges=badges, earns=(BadgeCode.FEW_WORDS,))

    result = await use_case.execute(user_id=USER_ID, order=1, submitted_flag=FLAG)

    assert result.badges_awarded == (BadgeCode.FEW_WORDS,)


async def test_wrong_flags_and_resubmissions_earn_no_badges() -> None:
    for kwargs in ({}, {"solved": True}):
        use_case, _ = build(**kwargs)
        result = await use_case.execute(user_id=USER_ID, order=1, submitted_flag="BTB{WRONG}")
        assert result.badges_awarded == ()
