"""SQLAlchemy implementation of the LeaderboardRepository port (read model).

Computes an event's leaderboard live from the frozen scores on `tier_completions` with a
single aggregate query (ADR-0009). Read-only: it never writes and owns no transaction.

The query LEFT JOINs `participations` to `tier_completions` so every enrolled participant
appears — including those with zero solves (`total_score = 0`). Rows come back already in the
deterministic leaderboard order (`total_score` DESC, earliest `last_solved_at` ASC nulls last,
`username` ASC); the application assigns sequential ranks by position, so this adapter performs
no ranking.
"""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, nullslast, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.value_objects.leaderboard_standing import LeaderboardStanding
from app.infrastructure.db.models.participation import ParticipationModel
from app.infrastructure.db.models.tier_completion import TierCompletionModel
from app.infrastructure.db.models.user import UserModel


class SQLAlchemyLeaderboardRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_for_event(self, event_id: UUID) -> list[LeaderboardStanding]:
        total_score = func.coalesce(func.sum(TierCompletionModel.awarded_points), 0).label(
            "total_score"
        )
        last_solved_at = func.max(TierCompletionModel.solved_at).label("last_solved_at")
        solved_count = func.count(TierCompletionModel.id).label("solved_count")

        stmt = (
            select(
                UserModel.id,
                UserModel.display_name,
                total_score,
                last_solved_at,
                solved_count,
            )
            .select_from(ParticipationModel)
            .join(UserModel, UserModel.id == ParticipationModel.user_id)
            .outerjoin(
                TierCompletionModel,
                TierCompletionModel.participation_id == ParticipationModel.id,
            )
            .where(ParticipationModel.event_id == event_id)
            # `username` is grouped (and ordered) purely as the final tie-breaker: it is unique,
            # so it guarantees a strict, deterministic total order when two participants have the
            # same total_score AND the same last_solved_at (otherwise the DB could return equal
            # rows in an arbitrary order between requests). It is not shown to clients.
            .group_by(UserModel.id, UserModel.username, UserModel.display_name)
            # Deterministic order (ADR-0009): highest score first; ties broken by the earliest
            # deciding solve; then username for a strict total order.
            .order_by(
                total_score.desc(),
                nullslast(last_solved_at.asc()),
                UserModel.username.asc(),
            )
        )

        rows = (await self._session.execute(stmt)).all()
        return [
            LeaderboardStanding(
                user_id=row.id,
                display_name=row.display_name,
                total_score=int(row.total_score),
                last_solved_at=row.last_solved_at,
                solved_count=int(row.solved_count),
            )
            for row in rows
        ]
