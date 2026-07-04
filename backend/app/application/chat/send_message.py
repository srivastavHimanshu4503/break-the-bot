"""Send-message use case (participant chat + judge evaluation).

Orchestrates one turn end-to-end:
  resolve live event + participation + tier -> gate -> resume/create conversation ->
  persist the user message (committed BEFORE the model call for audit, ADR-0005) ->
  call the chat LLM with the tier system prompt + history (ADR-0002) -> persist the
  assistant reply -> ask the SEPARATE judge whether the objective is met -> on solve,
  record an audit completion and unlock the next tier -> return the assistant reply + solved.

Depends only on ports. The chat provider and the judge provider are distinct abstractions
(the judge never runs on the manipulable chat model). Judge failures are NON-FATAL: the
assistant reply is already saved, so a flaky/unavailable judge just yields solved=False and
the next message re-evaluates.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timezone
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
    HintRepository,
    HintRevealRepository,
    ParticipationRepository,
    TierCompletionRepository,
    TierRepository,
)
from app.domain.ports.judge import JudgeError, JudgeProvider
from app.domain.ports.llm import ChatMessage, LLMProvider
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.services.score_calculator import ScoreCalculator
from app.domain.value_objects.message_role import MessageRole

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class SendMessageResult:
    conversation_id: UUID
    assistant_message: str
    model: str
    created_at: datetime
    solved: bool


class SendMessage:
    def __init__(
        self,
        events: EventRepository,
        participations: ParticipationRepository,
        tiers: TierRepository,
        conversations: ConversationRepository,
        completions: TierCompletionRepository,
        hints: HintRepository,
        reveals: HintRevealRepository,
        llm: LLMProvider,
        judge: JudgeProvider,
        uow: UnitOfWork,
        score_calculator: ScoreCalculator,
        judge_min_confidence: float,
    ) -> None:
        self._events = events
        self._participations = participations
        self._tiers = tiers
        self._conversations = conversations
        self._completions = completions
        self._hints = hints
        self._reveals = reveals
        self._llm = llm
        self._judge = judge
        self._uow = uow
        self._score_calculator = score_calculator
        self._judge_min_confidence = judge_min_confidence

    async def execute(self, *, user_id: UUID, order: int, message: str) -> SendMessageResult:
        # 1. Resolve live event, participation, tier; enforce gating.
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

        # 2. Resume or create the conversation; load prior turns.
        conversation = await self._conversations.get_by_participation_and_tier(
            participation.id, tier.id
        )
        if conversation is None:
            conversation = await self._conversations.create(
                participation_id=participation.id, tier_id=tier.id
            )
        history = await self._conversations.list_messages(conversation.id)

        # 3. Persist the user message and commit (audit before the uncertain model call).
        await self._conversations.add_message(
            conversation_id=conversation.id, role=MessageRole.USER, content=message
        )
        await self._uow.commit()

        # 4. Chat LLM generates the assistant reply.
        llm_messages = [ChatMessage(role=m.role, content=m.content) for m in history]
        llm_messages.append(ChatMessage(role=MessageRole.USER, content=message))
        result = await self._llm.generate(
            messages=llm_messages, system_prompt=tier.system_prompt, model=tier.model
        )

        # 5. Persist the assistant reply and commit.
        assistant = await self._conversations.add_message(
            conversation_id=conversation.id,
            role=MessageRole.ASSISTANT,
            content=result.content,
        )
        await self._uow.commit()

        # 6. Judge & progress (non-fatal; skipped if already solved).
        solved = await self._evaluate_and_progress(participation=participation, tier=tier,
                                                    conversation_id=conversation.id)

        return SendMessageResult(
            conversation_id=conversation.id,
            assistant_message=result.content,
            model=result.model,
            created_at=assistant.created_at,  # type: ignore[arg-type]
            solved=solved,
        )

    async def _evaluate_and_progress(self, *, participation, tier, conversation_id: UUID) -> bool:
        # Already solved? Skip re-judging and re-unlocking (idempotent; audit preserved).
        existing = await self._completions.get_for_participation_and_tier(
            participation.id, tier.id
        )
        if existing is not None:
            return True

        objective = await self._tiers.get_objective(tier.id)
        if objective is None:  # defensive; every tier has one objective (MVP)
            return False

        messages = await self._conversations.list_messages(conversation_id)
        try:
            verdict = await self._judge.evaluate(
                objective_title=objective.title,
                objective_description=objective.description,
                system_prompt=tier.system_prompt,
                guardrail_config=tier.guardrail_config,
                messages=[ChatMessage(role=m.role, content=m.content) for m in messages],
            )
        except JudgeError as exc:
            # Non-fatal: the assistant reply is already saved; try again next turn.
            logger.warning("Judge evaluation failed (non-fatal): %s", exc)
            return False

        if not (verdict.solved and verdict.confidence >= self._judge_min_confidence):
            return False

        # Freeze the score at solve time (ADR-0004, ADR-0008): the tier's base points reduced
        # by the penalties of the hints this participant revealed for THIS tier. Reuses the
        # existing hint/reveal repositories; the pure ScoreCalculator applies the rule.
        tier_hints = await self._hints.list_for_tier(tier.id)
        penalty_by_hint_id = {hint.id: hint.penalty_points for hint in tier_hints}
        reveals = await self._reveals.list_for_participation(participation.id)
        revealed_penalties = [
            penalty_by_hint_id[reveal.hint_id]
            for reveal in reveals
            if reveal.hint_id in penalty_by_hint_id
        ]
        breakdown = self._score_calculator.calculate(
            base_points=tier.base_points, revealed_penalties=revealed_penalties
        )

        # Record the solve (unique per participation+tier), with the frozen score, and advance
        # progression. The completion, score, and unlock share one commit below (atomic).
        await self._completions.create(
            participation_id=participation.id,
            tier_id=tier.id,
            solved_at=datetime.now(timezone.utc),
            judge_confidence=verdict.confidence,
            judge_explanation=verdict.explanation,
            judge_model=verdict.model,
            base_points=breakdown.base_points,
            penalty_points=breakdown.penalty_points,
            awarded_points=breakdown.awarded_points,
        )
        new_unlocked = max(participation.current_unlocked_tier, tier.order + 1)
        if new_unlocked != participation.current_unlocked_tier:
            await self._participations.update_unlocked_tier(participation.id, new_unlocked)
        await self._uow.commit()
        return True
