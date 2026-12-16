"""Delete-unused-assets use case (ADR-0014).

Deletes uploaded images that no event's experience refers to (as a slide or a logo), across
every event, draft, live or ended. Images uploaded within the grace period are kept even when
unreferenced: an admin may have uploaded them into an open form that is not saved yet.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, timedelta, timezone

from app.domain.entities.asset import AssetCleanup
from app.domain.ports.assets import AssetRepository
from app.domain.ports.competition import EventRepository
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.services.experience_assets import referenced_asset_ids

UPLOAD_GRACE_PERIOD = timedelta(hours=24)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class DeleteUnusedAssets:
    def __init__(
        self,
        events: EventRepository,
        assets: AssetRepository,
        uow: UnitOfWork,
        grace_period: timedelta = UPLOAD_GRACE_PERIOD,
        now: Callable[[], datetime] = _utc_now,
    ) -> None:
        self._events = events
        self._assets = assets
        self._uow = uow
        self._grace_period = grace_period
        self._now = now

    async def execute(self) -> AssetCleanup:
        in_use: set[str] = set()
        for event in await self._events.list_all():
            in_use |= referenced_asset_ids(event.experience)
        result = await self._assets.delete_unreferenced(
            keep=in_use, uploaded_before=self._now() - self._grace_period
        )
        await self._uow.commit()
        return result
