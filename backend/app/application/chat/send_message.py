"""Send-message use case (participant chat).

Orchestrates one turn end-to-end:
  resolve live event + participation + tier -> gate -> resume/create conversation ->
  persist the user message (committed BEFORE the model call for audit, ADR-0005) ->
  call the chat LLM with the tier system prompt + history (ADR-0002) -> persist the
  assistant reply -> return the assistant reply.

Chat is the challenge ENVIRONMENT only. It never decides whether a tier is solved: solving is
a separate, deterministic step (SubmitFlag -> CompleteTier, ADR-0011). Depends only on ports.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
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
    ParticipationRepository,
    TierRepository,
)
from app.domain.ports.llm import ChatMessage, LLMProvider
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.value_objects.message_role import MessageRole


@dataclass(frozen=True)
class SendMessageResult:
    conversation_id: UUID
    assistant_message: str
    model: str
    created_at: datetime


class SendMessage:
    def __init__(
        self,
        events: EventRepository,
        participations: ParticipationRepository,
        tiers: TierRepository,
        conversations: ConversationRepository,
        llm: LLMProvider,
        uow: UnitOfWork,
    ) -> None:
        self._events = events
        self._participations = participations
        self._tiers = tiers
        self._conversations = conversations
        self._llm = llm
        self._uow = uow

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

        # 5. Persist the assistant reply and commit. Chat does not evaluate solves — a tier is
        # completed only via deterministic flag submission (SubmitFlag -> CompleteTier).
        assistant = await self._conversations.add_message(
            conversation_id=conversation.id,
            role=MessageRole.ASSISTANT,
            content=result.content,
        )
        await self._uow.commit()

        return SendMessageResult(
            conversation_id=conversation.id,
            assistant_message=result.content,
            model=result.model,
            created_at=assistant.created_at,  # type: ignore[arg-type]
        )
