"""Leaderboard repository port (read model).

A read-only projection over the frozen tier scores. Its single method returns one standing per
enrolled participant in an event, already in the deterministic leaderboard order. Rank is the
1-based position in this list and is assigned by the application layer (ADR-0009) — the
repository never assigns ranks and never writes.

Defined in the domain as a `typing.Protocol`; an infrastructure adapter implements it
structurally (Phase 2). It owns no transaction and performs no mutation.
"""

from __future__ import annotations

from typing import Protocol
from uuid import UUID

from app.domain.value_objects.leaderboard_standing import LeaderboardStanding


class LeaderboardRepository(Protocol):
    """Read-only aggregate query for an event's leaderboard."""

    async def get_for_event(self, event_id: UUID) -> list[LeaderboardStanding]:
        """Return every enrolled participant's standing for the event, in leaderboard order.

        - Includes participants with zero completions (`total_score = 0`) via a LEFT JOIN, so
          every enrolled participant appears.
        - Deterministic ordering: `total_score` DESC, then earliest `last_solved_at` ASC
          (nulls last), then `username` ASC. The caller assigns sequential ranks by position.
        """
        ...
