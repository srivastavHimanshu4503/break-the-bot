"""Leaderboard standing value object.

One participant's aggregated position for an event's leaderboard, as produced by the
`LeaderboardRepository` read model (Milestone 0.7): their total frozen score, the timestamp of
their most recent scoring solve (used only for tie-breaking), and how many tiers they have
solved. It deliberately carries **no rank** — rank is a sequential position assigned by the
application layer over the repository's deterministic ordering (ADR-0009).

Framework-free and immutable: a plain frozen dataclass with no I/O or library dependencies.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass(frozen=True)
class LeaderboardStanding:
    """One enrolled participant's aggregated leaderboard data (unranked)."""

    user_id: UUID
    display_name: str
    total_score: int  # sum of awarded_points across solved tiers (0 if none solved)
    last_solved_at: datetime | None  # MAX(solved_at); None when no solves (sorts last)
    solved_count: int  # number of tiers this participant has solved
