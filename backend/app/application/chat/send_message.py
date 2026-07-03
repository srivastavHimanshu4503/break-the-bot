"""Send-message use case (participant chat with a tier's AI).

Orchestrates the full turn: resolve the live event + participation + tier, enforce gating,
resume-or-create the conversation, persist the user message (committed for audit BEFORE the
model call — ADR-0005), call the LLM with the tier's server-side system prompt plus the
prior history (ADR-0002), persist the assistant reply, and return only the assistant text.

Depends only on ports (repositories, LLMProvider, UnitOfWork) — never on FastAPI, SQLAlchemy,
or Ollama (ADR-0006). The tier's system_prompt is used server-side and never returned.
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
        # 1. Resolve the live event and the participant's enrollment.
        event = await self._events.get_live()
        if event is None:
            raise NoLiveEventError("There is no live event.")

        participation = await self._participations.get_for_user_and_event(user_id, event.id)
        if participation is None:
            raise NotEnrolledError("You are not enrolled in the current event.")

        # 2. Resolve the tier by order within the live event, and enforce gating.
        tier = await self._tiers.get_by_event_and_order(event.id, order)
        if tier is None:
            raise TierNotFoundError("Tier not found in the current event.")
        if not participation.is_tier_unlocked(tier.order):
            raise TierLockedError("This tier is locked.")

        # 3. Resume or create the conversation for (participation, tier).
        conversation = await self._conversations.get_by_participation_and_tier(
            participation.id, tier.id
        )
        if conversation is None:
            conversation = await self._conversations.create(
                participation_id=participation.id, tier_id=tier.id
            )

        # 4. Load prior turns (history) BEFORE adding the new user message.
        history = await self._conversations.list_messages(conversation.id)

        # 5. Persist the user message and commit — the attempt is durably recorded even if
        #    the model call fails (auditability).
        await self._conversations.add_message(
            conversation_id=conversation.id, role=MessageRole.USER, content=message
        )
        await self._uow.commit()

        # 6. Build the LLM context: tier system prompt (server-side) + history + this message.
        llm_messages = [ChatMessage(role=m.role, content=m.content) for m in history]
        llm_messages.append(ChatMessage(role=MessageRole.USER, content=message))
        result = await self._llm.generate(
            messages=llm_messages,
            system_prompt=tier.system_prompt,
            model=tier.model,  # optional per-tier override; None -> provider default
        )

        # 7. Persist the assistant reply and commit.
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
            created_at=assistant.created_at,  # type: ignore[arg-type]  (set by the DB on insert)
        )
