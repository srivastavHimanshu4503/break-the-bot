"""SQLAlchemy implementation of the BadgeRepository port (ADR-0015).

Operates on the request-scoped session and does not commit. Awarding is idempotent: the
unique (participation, code) constraint skips badges the player already holds.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.badge import ParticipantBadge
from app.domain.value_objects.badge import BadgeCode
from app.infrastructure.db.models.badge import ParticipantBadgeModel


class SQLAlchemyBadgeRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def award(
        self,
        *,
        participation_id: UUID,
        tier_id: UUID,
        codes: Iterable[BadgeCode],
        awarded_at: datetime,
    ) -> list[BadgeCode]:
        wanted = list(codes)
        rows = [
            {"participation_id": participation_id, "code": code.value, "tier_id": tier_id, "awarded_at": awarded_at}
            for code in wanted
        ]
        if not rows:
            return []
        stmt = (
            insert(ParticipantBadgeModel)
            .values(rows)
            .on_conflict_do_nothing(constraint="uq_participant_badges_participation_code")
            .returning(ParticipantBadgeModel.code)
        )
        inserted = set((await self._session.execute(stmt)).scalars().all())
        return [code for code in wanted if code.value in inserted]

    async def list_for_participation(self, participation_id: UUID) -> list[ParticipantBadge]:
        stmt = (
            select(ParticipantBadgeModel)
            .where(ParticipantBadgeModel.participation_id == participation_id)
            .order_by(ParticipantBadgeModel.awarded_at, ParticipantBadgeModel.code)
        )
        return [
            ParticipantBadge(
                id=m.id,
                participation_id=m.participation_id,
                code=BadgeCode(m.code),
                tier_id=m.tier_id,
                awarded_at=m.awarded_at,
            )
            for m in (await self._session.execute(stmt)).scalars().all()
        ]
