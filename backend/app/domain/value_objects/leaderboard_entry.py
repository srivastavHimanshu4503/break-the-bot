"""Leaderboard entry value object (ranked).

A single ranked row of an event's leaderboard: a `LeaderboardStanding` enriched with its
1-based `rank`. Ranks are assigned by the application layer (Milestone 0.7, ADR-0009) by
iterating the repository's already-ordered standings — never by re-sorting.

Framework-free and immutable.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass(frozen=True)
class LeaderboardEntry:
    """One ranked leaderboard row."""

    rank: int  # 1-based position in the deterministic leaderboard order
    user_id: UUID
    display_name: str
    total_score: int
    last_solved_at: datetime | None
    solved_count: int
