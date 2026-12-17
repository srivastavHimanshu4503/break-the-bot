"""Integration tests: per-event experience packs (ADR-0014).

The admin event endpoints store and return an experience document; `GET /experience`
exposes only the live event's pack, without a token.
"""

from __future__ import annotations

from httpx import AsyncClient

from .support import API, activate, create_event

EVENTS = f"{API}/admin/events"
PNG = b"\x89PNG\r\n\x1a\n" + b"\x03" * 64


async def upload_png(client: AsyncClient, admin: dict[str, str], data: bytes = PNG) -> str:
    response = await client.post(
        f"{API}/admin/assets", headers={**admin, "Content-Type": "image/png"}, content=data
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def jungle(slide_image: str, logo: str | None = None) -> dict:
    document: dict = {
        "basePack": "spider",
        "themeId": "matrix-green",
        "story": {"title": "Jungle Run", "prologueTitle": "Base Camp"},
        "terminology": {"tier": "Trail", "tierPlural": "Trails"},
        "ui": {"login.welcomeTitle": "Welcome, explorer"},
        "prologueSlides": [{"title": "The jungle wakes", "image": slide_image}],
        "debriefs": {"1": "The jungle goes quiet. Trail 2 is open."},
    }
    if logo:
        document["branding"] = {"organizationName": "Expedition Co", "logo": logo}
    return document


# --- Admin create / update -------------------------------------------------------------------


async def test_an_event_is_created_with_an_experience_and_returns_it(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    image = await upload_png(client, admin_headers)
    logo = await upload_png(client, admin_headers, PNG + b"logo")

    event = await create_event(client, admin_headers, "Jungle", experience=jungle(image, logo))

    assert event["experience"] == jungle(image, logo)
    listed = (await client.get(EVENTS, headers=admin_headers)).json()
    assert listed[0]["experience"] == jungle(image, logo)


async def test_an_event_without_an_experience_uses_the_default_pack(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    event = await create_event(client, admin_headers, "Plain")

    assert event["experience"] is None


async def test_an_experience_with_images_that_were_never_uploaded_is_refused(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    missing = "f" * 64

    response = await client.post(
        EVENTS, headers=admin_headers, json={"name": "Jungle", "experience": jungle(missing)}
    )

    assert response.status_code == 422
    assert response.json() == {
        "detail": f"The experience refers to images that are not uploaded: {missing}"
    }
    assert (await client.get(EVENTS, headers=admin_headers)).json() == []


async def test_an_invalid_experience_document_is_refused(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.post(
        EVENTS,
        headers=admin_headers,
        json={"name": "Jungle", "experience": {"story": {"title": "x"}, "script": "<script>"}},
    )

    assert response.status_code == 422


async def test_editing_a_live_event_replaces_its_experience(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    first = await upload_png(client, admin_headers)
    second = await upload_png(client, admin_headers, PNG + b"second")
    event = await create_event(client, admin_headers, "Jungle", experience=jungle(first))
    await activate(client, admin_headers, event["id"])

    edited = await client.put(
        f"{EVENTS}/{event['id']}",
        headers=admin_headers,
        json={"name": "Jungle", "experience": jungle(second)},
    )
    cleared = await client.put(
        f"{EVENTS}/{event['id']}", headers=admin_headers, json={"name": "Jungle"}
    )

    assert edited.status_code == 200
    assert edited.json()["experience"]["prologueSlides"][0]["image"] == second
    assert cleared.json()["experience"] is None  # PUT is a full update


async def test_update_with_unknown_images_leaves_the_event_unchanged(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    image = await upload_png(client, admin_headers)
    event = await create_event(client, admin_headers, "Jungle", experience=jungle(image))

    response = await client.put(
        f"{EVENTS}/{event['id']}",
        headers=admin_headers,
        json={"name": "Renamed", "experience": jungle("e" * 64)},
    )

    assert response.status_code == 422
    stored = (await client.get(EVENTS, headers=admin_headers)).json()[0]
    assert stored["name"] == "Jungle"
    assert stored["experience"] == jungle(image)


# --- Public GET /experience ------------------------------------------------------------------


async def test_the_live_events_pack_is_public(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    image = await upload_png(client, admin_headers)
    event = await create_event(
        client, admin_headers, "Jungle", story="Find the idol.", experience=jungle(image)
    )
    await activate(client, admin_headers, event["id"])

    response = await client.get(f"{API}/experience")  # no token

    assert response.status_code == 200
    assert response.json() == {
        "event_name": "Jungle",
        "story": "Find the idol.",
        "experience": jungle(image),
    }


async def test_a_draft_events_pack_is_not_exposed(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    image = await upload_png(client, admin_headers)
    await create_event(client, admin_headers, "Secret draft", experience=jungle(image))

    response = await client.get(f"{API}/experience")

    assert response.status_code == 404
    assert response.json() == {"detail": "No live event."}


async def test_participants_see_the_experience_on_get_event(
    client: AsyncClient, admin_headers: dict[str, str], create_participant
) -> None:
    image = await upload_png(client, admin_headers)
    event = await create_event(client, admin_headers, "Jungle", experience=jungle(image))
    await activate(client, admin_headers, event["id"])
    headers = await create_participant("alice")

    response = await client.get(f"{API}/event", headers=headers)

    assert response.json()["experience"] == jungle(image)
