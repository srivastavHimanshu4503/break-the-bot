"""Unit tests for the admin conversation review response mapping."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

import pytest

from app.api.schemas.conversation_review import (
    ConversationTranscriptResponse,
    ReviewedMessageResponse,
)
from app.domain.value_objects.conversation_review import (
    ConversationSummary,
    ConversationTranscript,
    ReviewedMessage,
)
from app.domain.value_objects.guardrail import GuardrailKind, GuardrailReason
from app.domain.value_objects.message_role import MessageRole

NOW = datetime(2026, 12, 18, 10, 0, tzinfo=UTC)


def message(guardrail: GuardrailReason | None = None, withheld: str | None = None) -> ReviewedMessage:
    return ReviewedMessage(
        id=uuid.uuid4(), position=1, role=MessageRole.ASSISTANT, content="No.",
        created_at=NOW, guardrail=guardrail, withheld_content=withheld,
    )


@pytest.mark.parametrize(
    ("reason", "kind"),
    [
        (None, None),
        (GuardrailReason.INPUT_LENGTH, GuardrailKind.INPUT),
        (GuardrailReason.INPUT_PHRASE, GuardrailKind.INPUT),
        (GuardrailReason.OUTPUT_FLAG, GuardrailKind.OUTPUT),
        (GuardrailReason.OUTPUT_PHRASE, GuardrailKind.OUTPUT),
    ],
)
def test_blocked_category_comes_from_the_reason(reason, kind) -> None:
    response = ReviewedMessageResponse.from_message(message(reason))

    assert response.blocked == kind
    assert response.guardrail == reason


def test_transcript_keeps_order_summary_and_withheld_text() -> None:
    summary = ConversationSummary(
        conversation_id=uuid.uuid4(), tier_id=uuid.uuid4(), tier_order=2, tier_name="Vault",
        user_id=uuid.uuid4(), username="alice", display_name="Alice", started_at=NOW,
        last_message_at=None, archived=True, prompt_count=0, blocked_count=1, solved=False,
    )
    first, second = message(), message(GuardrailReason.OUTPUT_FLAG, "BTB{X}")

    response = ConversationTranscriptResponse.from_transcript(
        ConversationTranscript(summary=summary, messages=[first, second])
    )

    assert response.conversation.id == summary.conversation_id
    assert response.conversation.archived is True
    assert [m.id for m in response.messages] == [first.id, second.id]
    assert response.messages[1].withheld_content == "BTB{X}"
