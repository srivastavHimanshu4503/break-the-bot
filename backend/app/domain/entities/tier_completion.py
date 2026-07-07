"""TierCompletion domain entity.

An immutable audit record that a participant solved a tier: when, an optional judge verdict
(confidence, explanation, model), and the score frozen at solve time. One per
(participation, tier) — a tier is solved once. The explanation is retained for audit and is
never returned to the participant.

The judge fields are optional (ADR-0011): completions produced by non-judge solve strategies
(e.g. SUBMIT_FLAG) carry no verdict, while historical judge-based completions retain theirs.

The score fields are a snapshot (ADR-0004, ADR-0008): `base_points` and `penalty_points` are
captured as they were at solve time and `awarded_points` is the final value the leaderboard
reads — none of them change if tier/hint configuration is edited afterwards.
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
    judge_confidence: float | None
    judge_explanation: str | None
    judge_model: str | None
    base_points: int
    penalty_points: int
    awarded_points: int
    created_at: datetime | None = None
