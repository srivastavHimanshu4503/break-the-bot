"""Leaderboard response schemas (player-facing).

Deliberately minimal: each row exposes only `rank`, `user_id`, `display_name`, and
`total_score`, plus `is_me` so the frontend can highlight the caller. It does NOT expose
per-tier breakdown, base/penalty points, judge details, or `last_solved_at` — those are
internal scoring/tie-break signals.
"""

from __future__ import annotations

from uuid import UUID

from pydantic import BaseModel

from app.application.leaderboard.get_leaderboard import LeaderboardResult


class LeaderboardEventInfo(BaseModel):
    id: UUID
    name: str


class LeaderboardEntryResponse(BaseModel):
    rank: int
    user_id: UUID
    display_name: str
    total_score: int
    is_me: bool


class MeStanding(BaseModel):
    rank: int
    total_score: int


class LeaderboardResponse(BaseModel):
    event: LeaderboardEventInfo
    entries: list[LeaderboardEntryResponse]
    me: MeStanding | None  # the caller's own standing, or null if they aren't on the board

    @classmethod
    def from_result(cls, result: LeaderboardResult, *, current_user_id: UUID) -> "LeaderboardResponse":
        entries: list[LeaderboardEntryResponse] = []
        me: MeStanding | None = None
        for entry in result.entries:
            is_me = entry.user_id == current_user_id
            entries.append(
                LeaderboardEntryResponse(
                    rank=entry.rank,
                    user_id=entry.user_id,
                    display_name=entry.display_name,
                    total_score=entry.total_score,
                    is_me=is_me,
                )
            )
            if is_me:
                me = MeStanding(rank=entry.rank, total_score=entry.total_score)
        return cls(
            event=LeaderboardEventInfo(id=result.event.id, name=result.event.name),
            entries=entries,
            me=me,
        )
