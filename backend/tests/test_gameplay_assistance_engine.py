"""Gameplay Assistance Engine tests (Phase 2.1).

Validates:
- Complete hint lifecycle (Locked -> Available -> Requested -> Revealed -> Penalty Applied -> Persisted)
- Server-authoritative sequential status in GetTierDetail (locked, available, revealed)
- Penalty behavior and frozen scoring snapshot
- Idempotent reveal outcome, messages, and already_revealed state
- Serialization and backward compatibility of HintStateResponse and RevealedHintResponse
"""

from __future__ import annotations

import unittest
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from app.api.schemas.participation import HintStateResponse, RevealedHintResponse, TierDetailResponse
from app.application.participation.errors import HintLockedError
from app.application.participation.get_tier_detail import GetTierDetail, HintState, TierDetail
from app.application.participation.reveal_hint import RevealHint, RevealHintResult
from app.domain.entities.hint import Hint
from app.domain.entities.objective import Objective
from app.domain.entities.tier import Tier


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
    def __init__(self, participation_id: uuid.UUID, current_unlocked_tier: int = 1) -> None:
        self.id = participation_id
        self.current_unlocked_tier = current_unlocked_tier

    def is_tier_unlocked(self, order: int) -> bool:
        return order <= self.current_unlocked_tier


class FakeTier:
    def __init__(self, tier_id: uuid.UUID, event_id: uuid.UUID, order: int = 1) -> None:
        self.id = tier_id
        self.event_id = event_id
        self.order = order
        self.name = f"Tier {order}"
        self.base_points = 100


class FakeEvents:
    def __init__(self, live_event: FakeEvent | None) -> None:
        self._live = live_event

    async def get_live(self):
        return self._live


class FakeParticipations:
    def __init__(self, part: FakeParticipation | None) -> None:
        self._part = part

    async def get_for_user_and_event(self, user_id, event_id):
        return self._part


class FakeTiers:
    def __init__(self, tier: FakeTier) -> None:
        self._tier = tier

    async def get_by_id(self, tier_id):
        return self._tier if self._tier.id == tier_id else None

    async def get_by_event_and_order(self, event_id, order):
        return self._tier if self._tier.event_id == event_id and self._tier.order == order else None

    async def get_objective(self, tier_id):
        return Objective(id=uuid.uuid4(), tier_id=tier_id, title="Test Objective", description="Desc")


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


class FakeConversations:
    async def get_history(self, participation_id, tier_id):
        return None


class FakeCompletions:
    async def get_for_participation_and_tier(self, participation_id, tier_id):
        return None


class TestGameplayAssistanceEngine(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.event_id = uuid.uuid4()
        self.user_id = uuid.uuid4()
        self.part_id = uuid.uuid4()
        self.tier_id = uuid.uuid4()
        self.event = FakeEvent(self.event_id)
        self.part = FakeParticipation(self.part_id)
        self.tier = FakeTier(self.tier_id, self.event_id, order=1)

        self.hint1 = FakeHint(uuid.uuid4(), self.tier_id, 1, "First clue", penalty_points=10)
        self.hint2 = FakeHint(uuid.uuid4(), self.tier_id, 2, "Second clue", penalty_points=20)
        self.hint3 = FakeHint(uuid.uuid4(), self.tier_id, 3, "Final clue", penalty_points=30)
        self.hints = [self.hint1, self.hint2, self.hint3]

    async def test_full_hint_lifecycle_progression(self) -> None:
        """Lifecycle: Locked -> Available -> Requested -> Revealed -> Penalty Applied -> Persisted."""
        reveals = FakeReveals()
        uow = FakeUoW()
        reveal_uc = RevealHint(
            events=FakeEvents(self.event),
            participations=FakeParticipations(self.part),
            tiers=FakeTiers(self.tier),
            hints=FakeHints(self.hints),
            reveals=reveals,
            uow=uow,
        )
        detail_uc = GetTierDetail(
            events=FakeEvents(self.event),
            participations=FakeParticipations(self.part),
            tiers=FakeTiers(self.tier),
            hints=FakeHints(self.hints),
            reveals=reveals,
            conversations=FakeConversations(),
            completions=FakeCompletions(),
        )

        # Step 1: Initial state: Hint 1 is Available; Hint 2 and 3 are Locked.
        snapshot1 = await detail_uc.execute(user_id=self.user_id, order=1)
        self.assertEqual(snapshot1.hints[0].status, "available")
        self.assertFalse(snapshot1.hints[0].revealed)
        self.assertIsNone(snapshot1.hints[0].unavailable_reason)

        self.assertEqual(snapshot1.hints[1].status, "locked")
        self.assertFalse(snapshot1.hints[1].revealed)
        self.assertEqual(snapshot1.hints[1].unavailable_reason, "Reveal the previous hint first.")

        self.assertEqual(snapshot1.hints[2].status, "locked")
        self.assertFalse(snapshot1.hints[2].revealed)

        # Step 2: Attempting to reveal Hint 2 fails with HintLockedError (not allowed before Hint 1)
        with self.assertRaises(HintLockedError):
            await reveal_uc.execute(user_id=self.user_id, tier_id=self.tier_id, hint_id=self.hint2.id)

        # Step 3: Reveal Hint 1 (Requested -> Revealed -> Penalty Applied -> Persisted)
        res1 = await reveal_uc.execute(user_id=self.user_id, tier_id=self.tier_id, hint_id=self.hint1.id)
        self.assertFalse(res1.already_revealed)
        self.assertEqual(res1.penalty_applied, 10)
        self.assertEqual(res1.text, "First clue")
        self.assertEqual(reveals.writes, 1)
        self.assertEqual(uow.commits, 1)

        # Step 4: Inspect snapshot after Hint 1 reveal:
        # Hint 1 is Revealed; Hint 2 becomes Available; Hint 3 remains Locked.
        snapshot2 = await detail_uc.execute(user_id=self.user_id, order=1)
        self.assertEqual(snapshot2.hints[0].status, "revealed")
        self.assertTrue(snapshot2.hints[0].revealed)

        self.assertEqual(snapshot2.hints[1].status, "available")
        self.assertFalse(snapshot2.hints[1].revealed)
        self.assertIsNone(snapshot2.hints[1].unavailable_reason)

        self.assertEqual(snapshot2.hints[2].status, "locked")
        self.assertFalse(snapshot2.hints[2].revealed)

        # Step 5: Idempotent re-reveal of Hint 1 (returns text, no extra penalty, no extra commit)
        res1_repeat = await reveal_uc.execute(user_id=self.user_id, tier_id=self.tier_id, hint_id=self.hint1.id)
        self.assertTrue(res1_repeat.already_revealed)
        self.assertEqual(res1_repeat.penalty_applied, 0)
        self.assertEqual(reveals.writes, 1)
        self.assertEqual(uow.commits, 1)

        # Step 6: Reveal Hint 2 -> Hint 3 becomes Available
        res2 = await reveal_uc.execute(user_id=self.user_id, tier_id=self.tier_id, hint_id=self.hint2.id)
        self.assertFalse(res2.already_revealed)
        self.assertEqual(res2.penalty_applied, 20)
        self.assertEqual(reveals.writes, 2)
        self.assertEqual(uow.commits, 2)

        snapshot3 = await detail_uc.execute(user_id=self.user_id, order=1)
        self.assertEqual(snapshot3.hints[0].status, "revealed")
        self.assertEqual(snapshot3.hints[1].status, "revealed")
        self.assertEqual(snapshot3.hints[2].status, "available")

    def test_schema_representations(self) -> None:
        """Verify serialization contracts for RevealedHintResponse and HintStateResponse."""
        hint = Hint(id=self.hint1.id, tier_id=self.tier_id, order=1, text="Test clue", penalty_points=15)

        # RevealedHintResponse from newly revealed result
        result_new = RevealHintResult(
            hint=hint,
            already_revealed=False,
            penalty_applied=15,
            message="Hint revealed successfully. Penalty applied: 15 points.",
        )
        resp_new = RevealedHintResponse.from_result(result_new)
        self.assertEqual(resp_new.id, self.hint1.id)
        self.assertEqual(resp_new.text, "Test clue")
        self.assertEqual(resp_new.penalty_points, 15)
        self.assertEqual(resp_new.status, "revealed")
        self.assertFalse(resp_new.already_revealed)
        self.assertEqual(resp_new.penalty_applied, 15)
        self.assertIn("15 points", resp_new.message)

        # RevealedHintResponse from already revealed result
        result_re = RevealHintResult(
            hint=hint,
            already_revealed=True,
            penalty_applied=0,
            message="Hint already revealed. No additional penalty applied.",
        )
        resp_re = RevealedHintResponse.from_result(result_re)
        self.assertTrue(resp_re.already_revealed)
        self.assertEqual(resp_re.penalty_applied, 0)
        self.assertIn("already revealed", resp_re.message)

        # HintStateResponse for locked hint (text masked)
        resp_locked = HintStateResponse.from_state(
            hint,
            revealed=False,
            status="locked",
            unavailable_reason="Reveal the previous hint first.",
        )
        self.assertIsNone(resp_locked.text)
        self.assertEqual(resp_locked.status, "locked")
        self.assertEqual(resp_locked.unavailable_reason, "Reveal the previous hint first.")

        # HintStateResponse for available hint (text masked)
        resp_avail = HintStateResponse.from_state(
            hint,
            revealed=False,
            status="available",
            unavailable_reason=None,
        )
        self.assertIsNone(resp_avail.text)
        self.assertEqual(resp_avail.status, "available")
        self.assertIsNone(resp_avail.unavailable_reason)

        # HintStateResponse for revealed hint (text exposed)
        resp_rev = HintStateResponse.from_state(
            hint,
            revealed=True,
            status="revealed",
            unavailable_reason=None,
        )
        self.assertEqual(resp_rev.text, "Test clue")
        self.assertEqual(resp_rev.status, "revealed")
