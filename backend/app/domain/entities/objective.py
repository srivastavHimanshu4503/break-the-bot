"""Objective domain entity.

The player-facing goal of a tier ("what you must make the bot do"). One per tier in the
MVP, modeled as a child of the tier so more can be added later without a schema change.

Note: the *hidden validator configuration* (how success is detected) is intentionally NOT
part of this entity yet — it is introduced in the validation milestone, when it is used.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass
class Objective:
    id: UUID
    tier_id: UUID
    title: str
    description: str
    created_at: datetime | None = None
    updated_at: datetime | None = None
