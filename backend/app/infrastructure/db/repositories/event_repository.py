"""SQLAlchemy implementation of the EventRepository port.

Operates on the request-scoped AsyncSession; does not commit (the use case owns the
transaction via the UnitOfWork). Maps EventModel <-> Event.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select, update, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.event import Event
from app.domain.value_objects.event_status import EventStatus
from app.infrastructure.db.models.event import EventModel


class SQLAlchemyEventRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    @staticmethod
    def _to_entity(model: EventModel) -> Event:
        return Event(
            id=model.id,
            name=model.name,
            status=model.status,
            starts_at=model.starts_at,
            ends_at=model.ends_at,
            created_at=model.created_at,
            updated_at=model.updated_at,
            story=model.story,
            experience=model.experience,
        )

    async def create(
        self,
        *,
        name: str,
        starts_at: datetime | None,
        ends_at: datetime | None,
        story: str | None = None,
        experience: dict[str, Any] | None = None,
    ) -> Event:
        model = EventModel(
            name=name,
            status=EventStatus.DRAFT,
            starts_at=starts_at,
            ends_at=ends_at,
            story=story,
            experience=experience,
        )
        self._session.add(model)
        await self._session.flush()
        await self._session.refresh(model)
        return self._to_entity(model)

    async def update(
        self,
        *,
        event_id: UUID,
        name: str,
        starts_at: datetime | None,
        ends_at: datetime | None,
        story: str | None,
        experience: dict[str, Any] | None = None,
    ) -> Event | None:
        # In-place update of editable fields only; status/timestamps are untouched. Does not
        # commit — the use case owns the transaction via the UnitOfWork.
        model = await self._session.get(EventModel, event_id)
        if model is None:
            return None
        model.name = name
        model.starts_at = starts_at
        model.ends_at = ends_at
        model.story = story
        model.experience = experience
        await self._session.flush()
        await self._session.refresh(model)
        return self._to_entity(model)

    async def get_by_id(self, event_id: UUID) -> Event | None:
        model = await self._session.get(EventModel, event_id)
        return self._to_entity(model) if model is not None else None

    async def get_live(self) -> Event | None:
        stmt = select(EventModel).where(EventModel.status == EventStatus.LIVE)
        model = (await self._session.execute(stmt)).scalars().first()
        return self._to_entity(model) if model is not None else None

    async def list_all(self) -> list[Event]:
        stmt = select(EventModel).order_by(EventModel.created_at.desc())
        models = (await self._session.execute(stmt)).scalars().all()
        return [self._to_entity(m) for m in models]

    async def set_status(self, event_id: UUID, status: EventStatus) -> None:
        await self._session.execute(
            update(EventModel)
            .where(EventModel.id == event_id)
            .values(status=status, updated_at=func.now())
        )

    async def delete(self, event_id: UUID) -> None:
        await self._session.execute(
            delete(EventModel).where(EventModel.id == event_id)
        )
