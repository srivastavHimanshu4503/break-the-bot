"""Chat request/response schemas.

The response deliberately excludes the tier's system prompt and any provider/model
configuration beyond the model name the reply came from.
"""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.value_objects.guardrail import GuardrailKind


class ChatRequest(BaseModel):
    # Prompt-length guard: keep a single turn bounded.
    message: str = Field(min_length=1, max_length=8000)


class ChatResponse(BaseModel):
    conversation_id: UUID
    assistant_message: str
    model: str
    created_at: datetime
    # "input" or "output" when the tier's guardrails refused this turn (ADR-0016); the
    # matched rule is never exposed.
    blocked: GuardrailKind | None = None
