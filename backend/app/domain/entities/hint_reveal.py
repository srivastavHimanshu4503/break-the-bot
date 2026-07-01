"""HintReveal domain entity.

Records that a participation revealed a particular hint. Unique per (participation, hint),
so revealing the same hint twice is a no-op. This is the data the scoring milestone will
read to apply hint penalties.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass
class HintReveal:
    id: UUID
    participation_id: UUID
    hint_id: UUID
    revealed_at: datetime | None = None
