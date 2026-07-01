"""Tier domain entity.

A first-class configured challenge within an event (ADR-0001). Ordered sequentially; each
tier owns one objective (MVP) and its hints. `system_prompt` and `guardrail_config` are
hidden from participants (never serialized to player-facing responses). `provider`/`model`
are optional overrides of the default LLM (used in a later milestone).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any
from uuid import UUID


@dataclass
class Tier:
    id: UUID
    event_id: UUID
    order: int  # 1..N, unique within the event
    name: str
    system_prompt: str
    guardrail_config: dict[str, Any] = field(default_factory=dict)
    provider: str | None = None
    model: str | None = None
    base_points: int = 0
    created_at: datetime | None = None
    updated_at: datetime | None = None
