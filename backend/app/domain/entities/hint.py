"""Hint domain entity.

A tier offers ordered hints. Revealing a hint reduces the maximum score obtainable for that
tier by `penalty_points` (ADR-0004). Exactly how penalties combine into a final score is a
scoring-milestone concern; here we only store the per-hint penalty value.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass
class Hint:
    id: UUID
    tier_id: UUID
    order: int  # 1..N, unique within the tier
    text: str
    penalty_points: int
    created_at: datetime | None = None
