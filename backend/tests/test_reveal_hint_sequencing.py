"""Sequential hint-unlocking rule (RevealHint).

A hint may be revealed only once every hint of the same tier with a LOWER `order` has already
been revealed by this participant; re-revealing an already-revealed hint is idempotent. These
tests exercise the rule in isolation with in-memory fakes (no database), since it is core
gameplay logic that must not regress.
"""

from __future__ import annotations

import unittest
import uuid
from dataclasses import dataclass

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
        return True


class FakeTier:
    def __init__(self, tier_id: uuid.UUID, event_id: uuid.UUID) -> None:
        self.id = tier_id
        self.event_id = event_id
        self.order = 1


class FakeEvents:
    def __init__(self, live_event: FakeEvent) -> None:
        self._live = live_event

    async def get_live(self):
        return self._live


class FakeParticipations:
    def __init__(self, part: FakeParticipation) -> None:
        self._part = part

    async def get_for_user_and_event(self, user_id, event_id):
        return self._part


class FakeTiers:
    def __init__(self, tier: FakeTier) -> None:
        self._tier = tier

    async def get_by_id(self, tier_id):
        return self._tier


class FakeHints:
    def __init__(self, hints: list[FakeHint]) -> None:
        self._by_id = {h.id: h for h in hints}
        self._all = list(hints)

    async def get_by_id(self, hint_id):
        return self._by_id.get(hint_id)

    async def list_for_tier(self, tier_id):
        return sorted([h for h in self._all if h.tier_id == tier_id], key=lambda h: h.order)


@dataclass
class FakeHintReveal:
    hint_id: uuid.UUID


class FakeReveals:
    def __init__(self, already_revealed_ids: set[uuid.UUID] | None = None) -> None:
        self.revealed = set(already_revealed_ids or ())
        self.writes: int = 0

    async def is_revealed(self, participation_id: uuid.UUID, hint_id: uuid.UUID) -> bool:
        return hint_id in self.revealed

    async def list_for_participation(self, participation_id: uuid.UUID) -> list[FakeHintReveal]:
        return [FakeHintReveal(hint_id=h_id) for h_id in self.revealed]

    async def reveal(self, *, participation_id: uuid.UUID, hint_id: uuid.UUID) -> FakeHintReveal:
        if hint_id not in self.revealed:
            self.revealed.add(hint_id)
            self.writes += 1
        return FakeHintReveal(hint_id=hint_id)


class FakeUoW:
    def __init__(self) -> None:
        self.commits: int = 0

    async def commit(self) -> None:
        self.commits += 1

    async def rollback(self) -> None:
        pass


EVENT_ID = uuid.uuid4()
USER_ID = uuid.uuid4()
PART_ID = uuid.uuid4()
TIER_ID = uuid.uuid4()


def build(
    hints: list[FakeHint],
    already_revealed: set[uuid.UUID] | None = None,
) -> tuple[RevealHint, FakeReveals, FakeUoW]:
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

class TestRevealHintSequencing(unittest.IsolatedAsyncioTestCase):
    """Unit tests for sequential hint unlocking logic."""

    async def test_hint1_can_be_revealed_first(self) -> None:
        h1, h2, h3 = three_hints()
        h1.penalty_points = 15
        uc, reveals, uow = build([h1, h2, h3])
        result = await _reveal(uc, h1.id)
        self.assertEqual(result.id, h1.id)
        self.assertFalse(result.already_revealed)
        self.assertEqual(result.penalty_applied, 15)
        self.assertIn("15 points", result.message)
        self.assertEqual(reveals.writes, 1)
        self.assertEqual(uow.commits, 1)

    async def test_hint2_before_hint1_is_locked(self) -> None:
        h1, h2, h3 = three_hints()
        uc, reveals, uow = build([h1, h2, h3])
        with self.assertRaises(HintLockedError):
            await _reveal(uc, h2.id)
        self.assertEqual(reveals.writes, 0)
        self.assertEqual(uow.commits, 0)

    async def test_hint3_before_hint2_is_locked(self) -> None:
        h1, h2, h3 = three_hints()
        uc, reveals, uow = build([h1, h2, h3], already_revealed={h1.id})
        with self.assertRaises(HintLockedError):
            await _reveal(uc, h3.id)
        self.assertEqual(reveals.writes, 0)
        self.assertEqual(uow.commits, 0)

    async def test_hint2_after_hint1_succeeds(self) -> None:
        h1, h2, h3 = three_hints()
        h2.penalty_points = 25
        uc, reveals, uow = build([h1, h2, h3], already_revealed={h1.id})
        result = await _reveal(uc, h2.id)
        self.assertEqual(result.id, h2.id)
        self.assertFalse(result.already_revealed)
        self.assertEqual(result.penalty_applied, 25)
        self.assertEqual(reveals.writes, 1)
        self.assertEqual(uow.commits, 1)

    async def test_hint3_after_hint2_succeeds(self) -> None:
        h1, h2, h3 = three_hints()
        h3.penalty_points = 35
        uc, reveals, uow = build([h1, h2, h3], already_revealed={h1.id, h2.id})
        result = await _reveal(uc, h3.id)
        self.assertEqual(result.id, h3.id)
        self.assertFalse(result.already_revealed)
        self.assertEqual(result.penalty_applied, 35)
        self.assertEqual(reveals.writes, 1)
        self.assertEqual(uow.commits, 1)

    async def test_re_revealing_is_idempotent(self) -> None:
        h1, h2, h3 = three_hints()
        h1.penalty_points = 15
        uc, reveals, uow = build([h1, h2, h3], already_revealed={h1.id, h2.id, h3.id})
        result = await _reveal(uc, h1.id)  # already revealed
        self.assertEqual(result.id, h1.id)
        self.assertTrue(result.already_revealed)
        self.assertEqual(result.penalty_applied, 0)
        self.assertIn("already revealed", result.message)
        self.assertEqual(reveals.writes, 0)
        self.assertEqual(uow.commits, 0)

    async def test_single_hint_tier(self) -> None:
        only = FakeHint(uuid.uuid4(), TIER_ID, 1, "only hint", penalty_points=10)
        uc, reveals, uow = build([only])
        result = await _reveal(uc, only.id)
        self.assertEqual(result.id, only.id)
        self.assertFalse(result.already_revealed)
        self.assertEqual(result.penalty_applied, 10)
        self.assertEqual(reveals.writes, 1)
        self.assertEqual(uow.commits, 1)

    async def test_non_contiguous_order_values(self) -> None:
        # Orders 1, 5, 9 — the rule is "all LOWER-order hints revealed", never "+1 numbering".
        a = FakeHint(uuid.uuid4(), TIER_ID, 1, "a", penalty_points=10)
        b = FakeHint(uuid.uuid4(), TIER_ID, 5, "b", penalty_points=20)
        c = FakeHint(uuid.uuid4(), TIER_ID, 9, "c", penalty_points=30)

        uc, reveals, _ = build([a, b, c])
        with self.assertRaises(HintLockedError):
            await _reveal(uc, b.id)  # order 5 blocked while order 1 unrevealed

        uc, reveals, _ = build([a, b, c], already_revealed={a.id})
        res = await _reveal(uc, b.id)
        self.assertEqual(res.id, b.id)  # order 5 allowed once order 1 revealed
        self.assertFalse(res.already_revealed)
        self.assertEqual(res.penalty_applied, 20)

        uc, _, _ = build([a, b, c], already_revealed={a.id})
        with self.assertRaises(HintLockedError):
            await _reveal(uc, c.id)  # order 9 still blocked while order 5 unrevealed
