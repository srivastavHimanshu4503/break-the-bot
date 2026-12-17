"""Flag submission request/response schemas.

The response never contains the stored flag or any hint about the correct value; a wrong
submission simply returns `correct = false`.
"""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.domain.value_objects.badge import BadgeCode


class SubmitFlagRequest(BaseModel):
    # Bounded single submission; the exact value is compared server-side, never echoed back.
    flag: str = Field(min_length=1, max_length=512)


class SubmitFlagResponse(BaseModel):
    correct: bool  # whether the submitted flag matched the tier's flag
    already_solved: bool  # true if the tier was already solved before this submission
    # Points granted by THIS submission; null when the flag was wrong or the tier was already
    # solved (idempotent — no new score is awarded on resubmission).
    awarded_points: int | None = None
    # Badges this solve earned (ADR-0015), e.g. ["first_break", "clean_break"].
    badges_awarded: list[BadgeCode] = []
