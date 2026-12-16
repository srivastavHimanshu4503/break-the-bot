"""Update-event use case.

Updates an existing event's editable fields (name, starts_at, ends_at, story, experience) and
commits. Status/active-ended state, restart, tiers, and participants are NOT touched here;
those remain separate actions. Mirrors CreateEvent's normalization (trim the name; blank
story -> None; empty experience -> None) and its check that every image the experience
refers to is uploaded (ADR-0014). Owns the transaction (one commit). Depends only on ports.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from app.application.events.experience import ensure_assets_exist
from app.application.events.set_event_status import EventNotFoundError
from app.domain.entities.event import Event
from app.domain.ports.assets import AssetRepository
from app.domain.ports.competition import EventRepository
from app.domain.ports.unit_of_work import UnitOfWork


class UpdateEvent:
    def __init__(self, events: EventRepository, assets: AssetRepository, uow: UnitOfWork) -> None:
        self._events = events
        self._assets = assets
        self._uow = uow

    async def execute(
        self,
        *,
        event_id: UUID,
        name: str,
        starts_at: datetime | None = None,
        ends_at: datetime | None = None,
        story: str | None = None,
        experience: dict[str, Any] | None = None,
    ) -> Event:
        await ensure_assets_exist(self._assets, experience)
        normalized_story = story.strip() if story and story.strip() else None
        event = await self._events.update(
            event_id=event_id,
            name=name.strip(),
            starts_at=starts_at,
            ends_at=ends_at,
            story=normalized_story,
            experience=experience or None,
        )
        if event is None:
            raise EventNotFoundError("Event not found.")
        await self._uow.commit()
        return event
