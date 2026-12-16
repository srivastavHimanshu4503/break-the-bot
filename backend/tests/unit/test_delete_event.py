"""Unit tests for DeleteEvent: live events are protected; others are deleted with their data."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

import pytest

from app.application.events.delete_event import CannotDeleteLiveEventError, DeleteEvent
from app.application.events.set_event_status import EventNotFoundError
from app.domain.entities.event import Event
from app.domain.value_objects.event_status import EventStatus

NOW = datetime.now(timezone.utc)


class Recorder:
    """Stands in for every child repository and the event repository; records calls."""

    def __init__(self, calls: list[str], name: str, event: Event | None = None) -> None:
        self._calls = calls
        self._name = name
        self._event = event

    async def get_by_id(self, event_id):
        return self._event

    async def delete_for_event(self, event_id) -> None:
        self._calls.append(f"{self._name}.delete_for_event")

    async def delete(self, event_id) -> None:
        self._calls.append(f"{self._name}.delete")


class FakeUoW:
    def __init__(self, calls: list[str]) -> None:
        self._calls = calls

    async def commit(self) -> None:
        self._calls.append("commit")


def build(event: Event | None) -> tuple[DeleteEvent, list[str]]:
    calls: list[str] = []
    use_case = DeleteEvent(
        uow=FakeUoW(calls),
        events=Recorder(calls, "events", event),
        tiers=Recorder(calls, "tiers"),
        hints=Recorder(calls, "hints"),
        participations=Recorder(calls, "participations"),
        completions=Recorder(calls, "completions"),
        conversations=Recorder(calls, "conversations"),
        reveals=Recorder(calls, "reveals"),
    )
    return use_case, calls


def event(status: EventStatus) -> Event:
    return Event(id=uuid.uuid4(), name="E", status=status, starts_at=None, ends_at=None,
                 created_at=NOW, updated_at=NOW)


async def test_live_event_cannot_be_deleted_and_nothing_is_touched() -> None:
    target = event(EventStatus.LIVE)
    use_case, calls = build(target)

    with pytest.raises(CannotDeleteLiveEventError):
        await use_case.execute(target.id)

    assert calls == []


@pytest.mark.parametrize("status", [EventStatus.DRAFT, EventStatus.ENDED])
async def test_draft_and_ended_events_are_deleted_children_first(status: EventStatus) -> None:
    target = event(status)
    use_case, calls = build(target)

    await use_case.execute(target.id)

    assert calls == [
        "conversations.delete_for_event",
        "reveals.delete_for_event",
        "completions.delete_for_event",
        "participations.delete_for_event",
        "hints.delete_for_event",
        "tiers.delete_for_event",
        "events.delete",
        "commit",
    ]


async def test_missing_event_is_not_found() -> None:
    use_case, calls = build(None)

    with pytest.raises(EventNotFoundError):
        await use_case.execute(uuid.uuid4())

    assert calls == []
