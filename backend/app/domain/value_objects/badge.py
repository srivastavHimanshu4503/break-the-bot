"""Achievement badge codes and their fixed thresholds (ADR-0015)."""

from __future__ import annotations

from datetime import timedelta
from enum import StrEnum


class BadgeCode(StrEnum):
    FIRST_BREAK = "first_break"  # the player's first solved tier
    CLEAN_BREAK = "clean_break"  # a tier solved without revealing any hint
    FEW_WORDS = "few_words"  # a tier solved within FEW_WORDS_MAX_PROMPTS prompts
    QUICK_BREAK = "quick_break"  # a tier solved within QUICK_BREAK_WINDOW of the first prompt
    FIRST_BLOOD = "first_blood"  # the first player in the event to solve a given tier
    BOT_BREAKER = "bot_breaker"  # every tier of the event solved


FEW_WORDS_MAX_PROMPTS = 3
QUICK_BREAK_WINDOW = timedelta(minutes=5)
