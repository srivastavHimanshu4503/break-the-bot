"""Get-leaderboard use case (read-only).

Resolves the single live event and returns its leaderboard. The repository already returns
standings in the deterministic ADR-0009 order, so this use case **must not re-sort** — it only
assigns sequential 1-based ranks by iterating that ordered list, and returns the live event
alongside the ranked entries.

Depends only on ports (`EventRepository`, `LeaderboardRepository`). Read-only: no writes, no
transaction.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.application.participation.errors import NoLiveEventError
from app.domain.entities.event import Event
from app.domain.ports.competition import EventRepository
from app.domain.ports.leaderboard import LeaderboardRepository
from app.domain.value_objects.leaderboard_entry import LeaderboardEntry


@dataclass(frozen=True)
class LeaderboardResult:
    event: Event
    entries: list[LeaderboardEntry]


class GetLeaderboard:
    def __init__(
        self, events: EventRepository, leaderboard: LeaderboardRepository
    ) -> None:
        self._events = events
        self._leaderboard = leaderboard

    async def execute(self) -> LeaderboardResult:
        event = await self._events.get_live()
        if event is None:
            raise NoLiveEventError("There is no live event.")

        standings = await self._leaderboard.get_for_event(event.id)
        # Assign sequential ranks by POSITION in the already-ordered list (ADR-0009).
        # Do not re-sort — the repository's ordering is authoritative.
        entries = [
            LeaderboardEntry(
                rank=position,
                user_id=standing.user_id,
                display_name=standing.display_name,
                total_score=standing.total_score,
                last_solved_at=standing.last_solved_at,
                solved_count=standing.solved_count,
            )
            for position, standing in enumerate(standings, start=1)
        ]
        return LeaderboardResult(event=event, entries=entries)
