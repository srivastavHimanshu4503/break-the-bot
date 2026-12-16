"""Unit tests for DeleteUnusedAssets (ADR-0014): every event's images are kept, only images
older than the grace period are considered, and the work is committed once."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from app.application.assets.delete_unused_assets import UPLOAD_GRACE_PERIOD, DeleteUnusedAssets
from app.domain.entities.asset import AssetCleanup
from app.domain.entities.event import Event
from app.domain.value_objects.event_status import EventStatus

NOW = datetime(2026, 12, 16, 12, 0, tzinfo=timezone.utc)
A, B, C = "a" * 64, "b" * 64, "c" * 64


def event(status: EventStatus, experience: dict | None) -> Event:
    return Event(
        id=uuid.uuid4(), name="E", status=status, starts_at=None, ends_at=None,
        created_at=NOW, updated_at=NOW, experience=experience,
    )


class FakeEvents:
    def __init__(self, events: list[Event]) -> None:
        self._events = events

    async def list_all(self) -> list[Event]:
        return self._events


class FakeAssets:
    def __init__(self) -> None:
        self.calls: list[dict] = []

    async def delete_unreferenced(self, *, keep: set[str], uploaded_before: datetime) -> AssetCleanup:
        self.calls.append({"keep": keep, "uploaded_before": uploaded_before})
        return AssetCleanup(deleted=2, freed_bytes=300)


class FakeUoW:
    def __init__(self) -> None:
        self.commits = 0

    async def commit(self) -> None:
        self.commits += 1


async def test_keeps_images_of_every_event_and_only_deletes_old_ones() -> None:
    events = FakeEvents([
        event(EventStatus.DRAFT, {"prologueSlides": [{"title": "s", "image": A}]}),
        event(EventStatus.LIVE, {"branding": {"logo": B}}),
        event(EventStatus.ENDED, {"prologueSlides": [{"title": "s", "image": C}]}),
        event(EventStatus.DRAFT, None),
    ])
    assets, uow = FakeAssets(), FakeUoW()

    result = await DeleteUnusedAssets(events=events, assets=assets, uow=uow, now=lambda: NOW).execute()

    assert result == AssetCleanup(deleted=2, freed_bytes=300)
    assert assets.calls == [{"keep": {A, B, C}, "uploaded_before": NOW - UPLOAD_GRACE_PERIOD}]
    assert uow.commits == 1


async def test_grace_period_is_24_hours_and_configurable() -> None:
    assets = FakeAssets()

    await DeleteUnusedAssets(
        events=FakeEvents([]), assets=assets, uow=FakeUoW(),
        grace_period=timedelta(minutes=5), now=lambda: NOW,
    ).execute()

    assert UPLOAD_GRACE_PERIOD == timedelta(hours=24)
    assert assets.calls == [{"keep": set(), "uploaded_before": NOW - timedelta(minutes=5)}]
