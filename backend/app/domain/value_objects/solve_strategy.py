"""Solve strategy value object.

Declares HOW a tier is solved. In V1 the platform supports a single strategy:

- SUBMIT_FLAG: the chat is the challenge environment; the participant makes the AI reveal a
  hidden flag, then submits it manually. The backend validates the submission
  deterministically — no LLM decides the result.

The enum exists now, even with one member, as the explicit and only extension point for
future challenge types (e.g. regex, JSON, aliases, or a returning LLM judge). Each would be
added as a new member without changing tiers that already exist (ADR-0011).
"""

from __future__ import annotations

from enum import Enum


class SolveStrategy(str, Enum):
    SUBMIT_FLAG = "submit_flag"
