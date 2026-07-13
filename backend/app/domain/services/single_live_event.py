"""Single-live-event rule (domain service).

The MVP invariant: at most one event may be LIVE at a time. This is the ONE authoritative
implementation of that rule — both `SetEventStatus` (activate) and `RestartEvent` call it, so
the business rule is never duplicated. It is a pure decision: callers fetch the current live
event (via `EventRepository.get_live`) and pass it in; this function performs no I/O.
"""

from __future__ import annotations

from uuid import UUID

from app.domain.entities.event import Event


class AnotherEventAlreadyLiveError(Exception):
    """Raised when a different event is already LIVE (violates the single-live invariant)."""


def ensure_single_live(*, target_event_id: UUID, live_event: Event | None) -> None:
    """Permit the target event to be/become LIVE only if no *other* event is currently LIVE.

    Raises `AnotherEventAlreadyLiveError` when a different event is already LIVE. If the live
    event IS the target (already live), this is a no-op — re-activating/restarting is allowed.
    """
    if live_event is not None and live_event.id != target_event_id:
        raise AnotherEventAlreadyLiveError("Another event is already live.")
