"""Message role value object.

The role of a single message in an LLM conversation. Shared by the LLM port now and by the
persisted conversation model in a later phase.
"""

from __future__ import annotations

from enum import Enum


class MessageRole(str, Enum):
    SYSTEM = "system"       # hidden tier instructions (never shown to participants)
    USER = "user"           # a participant's message
    ASSISTANT = "assistant"  # the model's reply
