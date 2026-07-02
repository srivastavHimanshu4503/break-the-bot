"""Conversation domain entity.

A participant's ongoing multi-turn chat for a single tier (ADR-0002). One conversation per
(participation, tier) — so a participant resumes the same conversation when they return.
Framework-free.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass
class Conversation:
    id: UUID
    participation_id: UUID
    tier_id: UUID
    created_at: datetime | None = None
    updated_at: datetime | None = None
