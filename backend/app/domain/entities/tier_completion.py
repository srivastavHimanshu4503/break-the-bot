"""TierCompletion domain entity.

An immutable audit record that a participant solved a tier: when, and the judge's verdict
(confidence, explanation, model). One per (participation, tier) — a tier is solved once.
The explanation is retained for audit and is never returned to the participant.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass
class TierCompletion:
    id: UUID
    participation_id: UUID
    tier_id: UUID
    solved_at: datetime
    judge_confidence: float
    judge_explanation: str
    judge_model: str
    created_at: datetime | None = None
