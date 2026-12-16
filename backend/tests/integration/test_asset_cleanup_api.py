"""Integration tests: deleting unused images (`POST /admin/assets/cleanup`, ADR-0014).

An image is deleted only when no event (draft, live or ended) uses it as a slide or logo, and
it was uploaded more than 24 hours ago. Ageing is simulated by moving `created_at` back.
"""

from __future__ import annotations

from httpx import AsyncClient

from .support import API, activate, create_event, end_event, execute_sql

CLEANUP = f"{API}/admin/assets/cleanup"


def png(tag: bytes) -> bytes:
    return b"\x89PNG\r\n\x1a\n" + tag * 16


async def upload(client: AsyncClient, admin: dict[str, str], data: bytes) -> str:
    response = await client.post(
        f"{API}/admin/assets", headers={**admin, "Content-Type": "image/png"}, content=data
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


async def age(asset_id: str, hours: int = 25) -> None:
    await execute_sql(
        "UPDATE assets SET created_at = now() - make_interval(hours => :hours) WHERE id = :id",
        hours=hours, id=asset_id,
    )


async def stored_ids() -> set[str]:
    return {row[0] for row in await execute_sql("SELECT id FROM assets")}


def slides(*images: str) -> dict:
    return {"prologueSlides": [{"title": f"Slide {i}", "image": image} for i, image in enumerate(images, 1)]}


async def test_old_unused_images_are_deleted_and_reported(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    unused = png(b"u")
    asset_id = await upload(client, admin_headers, unused)
    await age(asset_id)

    response = await client.post(CLEANUP, headers=admin_headers)

    assert response.status_code == 200
    assert response.json() == {"deleted": 1, "freed_bytes": len(unused)}
    assert await stored_ids() == set()
    assert (await client.get(f"{API}/assets/{asset_id}")).status_code == 404


async def test_images_used_by_any_event_are_kept(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    draft_slide = await upload(client, admin_headers, png(b"d"))
    live_logo = await upload(client, admin_headers, png(b"l"))
    ended_slide = await upload(client, admin_headers, png(b"e"))
    unused = await upload(client, admin_headers, png(b"x"))
    for asset_id in (draft_slide, live_logo, ended_slide, unused):
        await age(asset_id)

    await create_event(client, admin_headers, "Draft", experience=slides(draft_slide))
    ended = await create_event(client, admin_headers, "Ended", experience=slides(ended_slide))
    await activate(client, admin_headers, ended["id"])
    await end_event(client, admin_headers, ended["id"])
    live = await create_event(
        client, admin_headers, "Live", experience={"branding": {"logo": live_logo}}
    )
    await activate(client, admin_headers, live["id"])

    response = await client.post(CLEANUP, headers=admin_headers)

    assert response.json()["deleted"] == 1
    assert await stored_ids() == {draft_slide, live_logo, ended_slide}


async def test_recent_uploads_are_kept_even_when_unused(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    fresh = await upload(client, admin_headers, png(b"f"))
    almost_old = await upload(client, admin_headers, png(b"a"))
    await age(almost_old, hours=23)

    response = await client.post(CLEANUP, headers=admin_headers)

    assert response.json() == {"deleted": 0, "freed_bytes": 0}
    assert await stored_ids() == {fresh, almost_old}


async def test_uploading_an_old_image_again_restarts_its_grace_period(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    data = png(b"r")
    asset_id = await upload(client, admin_headers, data)
    await age(asset_id)

    assert await upload(client, admin_headers, data) == asset_id  # same bytes, same id
    response = await client.post(CLEANUP, headers=admin_headers)

    assert response.json()["deleted"] == 0
    assert await stored_ids() == {asset_id}


async def test_images_freed_by_editing_an_event_are_deleted(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    old_slide = await upload(client, admin_headers, png(b"o"))
    new_slide = await upload(client, admin_headers, png(b"n"))
    event = await create_event(client, admin_headers, "Jungle", experience=slides(old_slide))
    await client.put(
        f"{API}/admin/events/{event['id']}",
        headers=admin_headers,
        json={"name": "Jungle", "experience": slides(new_slide)},
    )
    await age(old_slide)
    await age(new_slide)

    response = await client.post(CLEANUP, headers=admin_headers)

    assert response.json()["deleted"] == 1
    assert await stored_ids() == {new_slide}


async def test_cleanup_with_nothing_stored_is_a_no_op(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.post(CLEANUP, headers=admin_headers)

    assert response.json() == {"deleted": 0, "freed_bytes": 0}


async def test_only_admins_can_clean_up(client: AsyncClient, create_participant) -> None:
    headers = await create_participant("alice")

    assert (await client.post(CLEANUP, headers=headers)).status_code == 403
    assert (await client.post(CLEANUP)).status_code == 401
