"""Event status value object.

An event moves through a small, explicit lifecycle:
- DRAFT: being authored by an admin; not yet joinable.
- LIVE:  participants may enroll and play.
- ENDED: finished; no further enrollment or play.

Only one event is expected to be LIVE at a time in the MVP.
"""

from __future__ import annotations

from enum import Enum


class EventStatus(str, Enum):
    DRAFT = "draft"
    LIVE = "live"
    ENDED = "ended"
