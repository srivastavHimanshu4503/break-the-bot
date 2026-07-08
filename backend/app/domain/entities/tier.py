"""Tier domain entity.

A first-class configured challenge within an event (ADR-0001). Ordered sequentially; each
tier owns one objective (MVP) and its hints. `system_prompt`, `guardrail_config`, and `flag`
are hidden from participants (never serialized to player-facing responses). `provider`/`model`
are optional overrides of the default LLM (used in a later milestone).

`solve_strategy` declares how the tier is solved and `flag` holds the secret answer for the
SUBMIT_FLAG strategy (ADR-0011). Both are plain data here; validation, persistence, and the
submission/completion flow arrive in later phases.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any
from uuid import UUID

from app.domain.value_objects.solve_strategy import SolveStrategy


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
    # How this tier is solved. V1 supports only SUBMIT_FLAG (ADR-0011).
    solve_strategy: SolveStrategy = SolveStrategy.SUBMIT_FLAG
    # The secret answer for SUBMIT_FLAG tiers (e.g. "BTB{OPEN_SESAME_7742}"). Server-side only;
    # never serialized to participants. Optional until authoring/persistence phases enforce it.
    flag: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
