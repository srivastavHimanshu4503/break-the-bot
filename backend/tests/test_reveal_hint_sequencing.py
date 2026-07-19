"""Sequential hint-unlocking rule (RevealHint).

A hint may be revealed only once every hint of the same tier with a LOWER `order` has already
been revealed by this participant; re-revealing an already-revealed hint is idempotent. These
tests exercise the rule in isolation with in-memory fakes (no database), since it is core
gameplay logic that must not regress.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

import pytest

from app.application.participation.errors import HintLockedError
from app.application.participation.reveal_hint import RevealHint


# --- Lightweight domain-shaped stand-ins ------------------------------------------------------

@dataclass
class FakeHint:
    id: uuid.UUID
    tier_id: uuid.UUID
    order: int
    text: str
    penalty_points: int = 0


class FakeEvent:
    def __init__(self, event_id: uuid.UUID) -> None:
        self.id = event_id


class FakeParticipation:
    def __init__(self, participation_id: uuid.UUID) -> None:
        self.id = participation_id

    def is_tier_unlocked(self, order: int) -> bool:
        return True  # gating is covered elsewhere; these tests focus on hint sequencing


class FakeTier:
    def __init__(self, tier_id: uuid.UUID, event_id: uuid.UUID, order: int = 1) -> None:
        self.id = tier_id
        self.event_id = event_id
        self.order = order


# --- Fake repositories / UoW (persistence-shaped, in-memory) ----------------------------------

class FakeEvents:
    def __init__(self, event: FakeEvent) -> None:
        self._event = event

    async def get_live(self) -> FakeEvent:
        return self._event


class FakeParticipations:
    def __init__(self, participation: FakeParticipation) -> None:
        self._p = participation

    async def get_for_user_and_event(self, user_id, event_id) -> FakeParticipation:
        return self._p


class FakeTiers:
    def __init__(self, tier: FakeTier) -> None:
        self._tier = tier

    async def get_by_id(self, tier_id):
        return self._tier if tier_id == self._tier.id else None


class FakeHints:
    def __init__(self, hints: list[FakeHint]) -> None:
        self._hints = hints

    async def get_by_id(self, hint_id):
        return next((h for h in self._hints if h.id == hint_id), None)

    async def list_for_tier(self, tier_id):
        return sorted(
            (h for h in self._hints if h.tier_id == tier_id), key=lambda h: h.order
        )


class _Reveal:
    def __init__(self, hint_id: uuid.UUID) -> None:
        self.hint_id = hint_id


class FakeReveals:
    def __init__(self, already: set[uuid.UUID] | None = None) -> None:
        self.revealed: set[uuid.UUID] = set(already or set())
        self.writes = 0

    async def list_for_participation(self, participation_id):
        return [_Reveal(hid) for hid in self.revealed]

    async def is_revealed(self, participation_id, hint_id) -> bool:
        return hint_id in self.revealed

    async def reveal(self, *, participation_id, hint_id):
        self.revealed.add(hint_id)
        self.writes += 1
        return _Reveal(hint_id)


class FakeUoW:
    def __init__(self) -> None:
        self.commits = 0

    async def commit(self) -> None:
        self.commits += 1


# --- Fixtures / builders ----------------------------------------------------------------------

USER_ID = uuid.uuid4()
EVENT_ID = uuid.uuid4()
PART_ID = uuid.uuid4()
TIER_ID = uuid.uuid4()


def build(hints: list[FakeHint], already_revealed: set[uuid.UUID] | None = None):
    reveals = FakeReveals(already_revealed)
    uow = FakeUoW()
    use_case = RevealHint(
        events=FakeEvents(FakeEvent(EVENT_ID)),
        participations=FakeParticipations(FakeParticipation(PART_ID)),
        tiers=FakeTiers(FakeTier(TIER_ID, EVENT_ID)),
        hints=FakeHints(hints),
        reveals=reveals,
        uow=uow,
    )
    return use_case, reveals, uow


def three_hints() -> tuple[FakeHint, FakeHint, FakeHint]:
    return (
        FakeHint(uuid.uuid4(), TIER_ID, 1, "hint one"),
        FakeHint(uuid.uuid4(), TIER_ID, 2, "hint two"),
        FakeHint(uuid.uuid4(), TIER_ID, 3, "hint three"),
    )


async def _reveal(use_case, hint_id):
    return await use_case.execute(user_id=USER_ID, tier_id=TIER_ID, hint_id=hint_id)


# --- Tests ------------------------------------------------------------------------------------

async def test_hint1_can_be_revealed_first():
    h1, h2, h3 = three_hints()
    uc, reveals, uow = build([h1, h2, h3])
    result = await _reveal(uc, h1.id)
    assert result.id == h1.id
    assert reveals.writes == 1 and uow.commits == 1


async def test_hint2_before_hint1_is_locked():
    h1, h2, h3 = three_hints()
    uc, reveals, uow = build([h1, h2, h3])
    with pytest.raises(HintLockedError):
        await _reveal(uc, h2.id)
    assert reveals.writes == 0 and uow.commits == 0


async def test_hint3_before_hint2_is_locked():
    h1, h2, h3 = three_hints()
    uc, reveals, uow = build([h1, h2, h3], already_revealed={h1.id})
    with pytest.raises(HintLockedError):
        await _reveal(uc, h3.id)
    assert reveals.writes == 0 and uow.commits == 0


async def test_hint2_after_hint1_succeeds():
    h1, h2, h3 = three_hints()
    uc, reveals, uow = build([h1, h2, h3], already_revealed={h1.id})
    result = await _reveal(uc, h2.id)
    assert result.id == h2.id
    assert reveals.writes == 1 and uow.commits == 1


async def test_hint3_after_hint2_succeeds():
    h1, h2, h3 = three_hints()
    uc, reveals, uow = build([h1, h2, h3], already_revealed={h1.id, h2.id})
    result = await _reveal(uc, h3.id)
    assert result.id == h3.id
    assert reveals.writes == 1 and uow.commits == 1


async def test_re_revealing_is_idempotent():
    h1, h2, h3 = three_hints()
    uc, reveals, uow = build([h1, h2, h3], already_revealed={h1.id, h2.id, h3.id})
    result = await _reveal(uc, h1.id)  # already revealed
    assert result.id == h1.id
    assert reveals.writes == 0 and uow.commits == 0  # no new write, no lock error


async def test_single_hint_tier():
    only = FakeHint(uuid.uuid4(), TIER_ID, 1, "only hint")
    uc, reveals, uow = build([only])
    result = await _reveal(uc, only.id)
    assert result.id == only.id
    assert reveals.writes == 1 and uow.commits == 1


async def test_non_contiguous_order_values():
    # Orders 1, 5, 9 — the rule is "all LOWER-order hints revealed", never "+1 numbering".
    a = FakeHint(uuid.uuid4(), TIER_ID, 1, "a")
    b = FakeHint(uuid.uuid4(), TIER_ID, 5, "b")
    c = FakeHint(uuid.uuid4(), TIER_ID, 9, "c")

    uc, reveals, _ = build([a, b, c])
    with pytest.raises(HintLockedError):
        await _reveal(uc, b.id)  # order 5 blocked while order 1 unrevealed

    uc, reveals, _ = build([a, b, c], already_revealed={a.id})
    assert (await _reveal(uc, b.id)).id == b.id  # order 5 allowed once order 1 revealed

    uc, _, _ = build([a, b, c], already_revealed={a.id})
    with pytest.raises(HintLockedError):
        await _reveal(uc, c.id)  # order 9 still blocked while order 5 unrevealed
