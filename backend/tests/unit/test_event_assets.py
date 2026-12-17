"""Unit tests for event assets and experience documents (ADR-0014).

Covers image type detection, the UploadAsset use case, the experience document schema, and
the check that an event's experience refers only to uploaded images.
"""

from __future__ import annotations

import hashlib
import uuid
from datetime import datetime, timezone

import pytest
from pydantic import ValidationError

from app.api.schemas.experience import MAX_PROLOGUE_SLIDES, MAX_UI_ENTRIES, ExperienceDocument
from app.application.assets.upload_asset import (
    AssetTooLargeError,
    EmptyAssetError,
    UnsupportedAssetTypeError,
    UploadAsset,
)
from app.application.events.create_event import CreateEvent
from app.application.events.experience import UnknownAssetError
from app.application.events.update_event import UpdateEvent
from app.domain.entities.asset import Asset
from app.domain.entities.event import Event
from app.domain.services.experience_assets import referenced_asset_ids
from app.domain.value_objects.event_status import EventStatus
from app.domain.value_objects.image_type import detect_image_type

NOW = datetime.now(timezone.utc)
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 32
WEBP = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x00" * 32
ID_A = "a" * 64
ID_B = "b" * 64


# --- Fakes -----------------------------------------------------------------------------------


class FakeAssets:
    def __init__(self, stored: set[str] | None = None) -> None:
        self.stored: dict[str, tuple[str, bytes]] = {i: ("image/png", PNG) for i in stored or set()}

    async def save(self, *, asset_id: str, content_type: str, data: bytes) -> Asset:
        self.stored.setdefault(asset_id, (content_type, data))
        kept_type, kept = self.stored[asset_id]
        return Asset(id=asset_id, content_type=kept_type, size=len(kept), created_at=NOW)

    async def get_content(self, asset_id: str):
        return None

    async def existing_ids(self, asset_ids) -> set[str]:
        return {i for i in asset_ids if i in self.stored}


class FakeEvents:
    def __init__(self) -> None:
        self.saved: dict | None = None

    def _event(self, **fields) -> Event:
        return Event(
            id=fields.get("event_id", uuid.uuid4()), name=fields["name"], status=EventStatus.DRAFT,
            starts_at=None, ends_at=None, created_at=NOW, updated_at=NOW,
            story=fields.get("story"), experience=fields.get("experience"),
        )

    async def create(self, **fields) -> Event:
        self.saved = fields
        return self._event(**fields)

    async def update(self, **fields) -> Event:
        self.saved = fields
        return self._event(**fields)


class FakeUoW:
    def __init__(self) -> None:
        self.commits = 0

    async def commit(self) -> None:
        self.commits += 1


# --- Image type detection --------------------------------------------------------------------


@pytest.mark.parametrize(
    ("data", "expected"),
    [(PNG, "image/png"), (JPEG, "image/jpeg"), (WEBP, "image/webp")],
)
def test_detects_accepted_image_types(data: bytes, expected: str) -> None:
    assert detect_image_type(data) == expected


@pytest.mark.parametrize(
    "data",
    [
        b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>",
        b"<!doctype html><html></html>",
        b"GIF89a" + b"\x00" * 10,
        b"RIFF\x00\x00\x00\x00WAVE",
        b"\x89PN",
        b"",
    ],
)
def test_rejects_everything_else(data: bytes) -> None:
    assert detect_image_type(data) is None


# --- UploadAsset -----------------------------------------------------------------------------


async def test_upload_stores_the_image_under_its_sha256_and_commits() -> None:
    assets, uow = FakeAssets(), FakeUoW()

    asset = await UploadAsset(assets=assets, uow=uow).execute(PNG)

    assert asset.id == hashlib.sha256(PNG).hexdigest()
    assert asset.content_type == "image/png"
    assert asset.size == len(PNG)
    assert uow.commits == 1


async def test_uploading_the_same_bytes_twice_returns_the_same_asset() -> None:
    assets = FakeAssets()
    use_case = UploadAsset(assets=assets, uow=FakeUoW())

    first = await use_case.execute(JPEG)
    second = await use_case.execute(JPEG)

    assert first.id == second.id
    assert len(assets.stored) == 1


async def test_upload_rejects_empty_oversized_and_unsupported_data() -> None:
    uow = FakeUoW()
    use_case = UploadAsset(assets=FakeAssets(), uow=uow, max_bytes=len(PNG))

    with pytest.raises(EmptyAssetError):
        await use_case.execute(b"")
    with pytest.raises(AssetTooLargeError):
        await use_case.execute(PNG + b"\x00")
    with pytest.raises(UnsupportedAssetTypeError):
        await use_case.execute(b"<svg/>")
    assert uow.commits == 0


# --- Experience document schema --------------------------------------------------------------


def full_document() -> dict:
    return {
        "basePack": "spider",
        "themeId": "void-purple",
        "story": {"title": "Jungle Run", "subtitle": "Base Camp", "prologueTitle": "Briefing"},
        "branding": {"aiName": "Warden", "logo": ID_A},
        "terminology": {"tier": "Trail", "tierPlural": "Trails"},
        "ui": {"login.welcomeTitle": "Welcome, explorer", "dashboard.noTiersText": "No trails yet."},
        "prologueSlides": [{"title": "The jungle wakes", "image": ID_B}],
        "debriefs": {"1": "The Warden falls silent.", "12": "Trail 12 is yours."},
    }


def test_a_full_document_round_trips_unchanged() -> None:
    assert ExperienceDocument.model_validate(full_document()).to_stored() == full_document()


def test_empty_parts_are_dropped_and_an_empty_document_stores_nothing() -> None:
    doc = ExperienceDocument.model_validate({"story": {}, "ui": {}, "prologueSlides": [], "basePack": "spider"})

    assert doc.to_stored() == {"basePack": "spider"}
    assert ExperienceDocument.model_validate({}).to_stored() is None


@pytest.mark.parametrize(
    "change",
    [
        lambda d: d.update(script="<script>"),  # unknown top-level key
        lambda d: d["story"].update(description="use event.story"),  # unknown story key
        lambda d: d["branding"].update(logo="not-a-hash"),
        lambda d: d["prologueSlides"][0].update(image="A" * 64),  # upper-case hex is not an id
        lambda d: d["prologueSlides"][0].update(title=""),
        lambda d: d.update(basePack="Spider Pack"),
        lambda d: d["ui"].update({"no_dots": "x"}),
        lambda d: d["ui"].update({"a.b": "x" * 501}),
        lambda d: d["terminology"].update(tier="x" * 81),
        lambda d: d["debriefs"].update({"0": "no tier zero"}),
        lambda d: d["debriefs"].update({"51": "past the last tier"}),
        lambda d: d["debriefs"].update({"one": "not a number"}),
        lambda d: d["debriefs"].update({"2": "x" * 301}),
        lambda d: d["debriefs"].update({"3": "   "}),
    ],
)
def test_invalid_documents_are_rejected(change) -> None:
    document = full_document()
    change(document)

    with pytest.raises(ValidationError):
        ExperienceDocument.model_validate(document)


def test_slide_and_ui_counts_are_bounded() -> None:
    slides = [{"title": f"S{i}", "image": ID_A} for i in range(MAX_PROLOGUE_SLIDES + 1)]
    ui = {f"screen.key{i}": "x" for i in range(MAX_UI_ENTRIES + 1)}

    with pytest.raises(ValidationError):
        ExperienceDocument.model_validate({"prologueSlides": slides})
    with pytest.raises(ValidationError):
        ExperienceDocument.model_validate({"ui": ui})


def test_text_is_trimmed() -> None:
    doc = ExperienceDocument.model_validate({"story": {"title": "  Jungle Run  "}})

    assert doc.to_stored() == {"story": {"title": "Jungle Run"}}


# --- Referenced images -----------------------------------------------------------------------


def test_referenced_asset_ids_are_the_logo_and_slide_images() -> None:
    assert referenced_asset_ids(full_document()) == {ID_A, ID_B}
    assert referenced_asset_ids(None) == set()
    assert referenced_asset_ids({"story": {"title": "x"}}) == set()


async def test_create_rejects_an_experience_with_images_that_are_not_uploaded() -> None:
    events, uow = FakeEvents(), FakeUoW()
    use_case = CreateEvent(events=events, assets=FakeAssets({ID_A}), uow=uow)

    with pytest.raises(UnknownAssetError) as error:
        await use_case.execute(name="E", experience=full_document())

    assert error.value.missing == [ID_B]
    assert events.saved is None
    assert uow.commits == 0


async def test_create_and_update_store_an_experience_whose_images_exist() -> None:
    events = FakeEvents()
    assets = FakeAssets({ID_A, ID_B})

    created = await CreateEvent(events=events, assets=assets, uow=FakeUoW()).execute(
        name="E", experience=full_document()
    )
    updated = await UpdateEvent(events=events, assets=assets, uow=FakeUoW()).execute(
        event_id=created.id, name="E", experience={}
    )

    assert created.experience == full_document()
    assert updated.experience is None  # an empty document means "the default pack"
