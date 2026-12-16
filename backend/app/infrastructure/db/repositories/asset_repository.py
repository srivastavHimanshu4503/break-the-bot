"""SQLAlchemy implementation of the AssetRepository port (ADR-0014).

Operates on the request-scoped AsyncSession and does not commit (the use case owns the
transaction). Saving is idempotent: assets are content-addressed, so an existing row with the
same id already holds the same bytes. Saving again refreshes `created_at` (the last upload
time), so a re-uploaded image gets a fresh clean-up grace period.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.asset import Asset, AssetCleanup, AssetContent
from app.infrastructure.db.models.asset import AssetModel


class SQLAlchemyAssetRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def save(self, *, asset_id: str, content_type: str, data: bytes) -> Asset:
        await self._session.execute(
            insert(AssetModel)
            .values(id=asset_id, content_type=content_type, size=len(data), data=data)
            .on_conflict_do_update(index_elements=[AssetModel.id], set_={"created_at": func.now()})
        )
        row = (
            await self._session.execute(
                select(AssetModel.id, AssetModel.content_type, AssetModel.size, AssetModel.created_at)
                .where(AssetModel.id == asset_id)
            )
        ).one()
        return Asset(id=row.id, content_type=row.content_type, size=row.size, created_at=row.created_at)

    async def get_content(self, asset_id: str) -> AssetContent | None:
        row = (
            await self._session.execute(
                select(AssetModel.content_type, AssetModel.data).where(AssetModel.id == asset_id)
            )
        ).first()
        return AssetContent(content_type=row.content_type, data=row.data) if row else None

    async def existing_ids(self, asset_ids: Iterable[str]) -> set[str]:
        wanted = list(set(asset_ids))
        if not wanted:
            return set()
        rows = await self._session.execute(select(AssetModel.id).where(AssetModel.id.in_(wanted)))
        return set(rows.scalars().all())

    async def delete_unreferenced(self, *, keep: set[str], uploaded_before: datetime) -> AssetCleanup:
        stmt = (
            delete(AssetModel)
            .where(AssetModel.created_at < uploaded_before)
            .returning(AssetModel.size)
        )
        if keep:
            stmt = stmt.where(AssetModel.id.not_in(list(keep)))
        sizes = (await self._session.execute(stmt)).scalars().all()
        return AssetCleanup(deleted=len(sizes), freed_bytes=sum(sizes))
