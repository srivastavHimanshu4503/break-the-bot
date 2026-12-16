"""Integration tests: experience pack images (ADR-0014).

`POST /admin/assets` (admin-only upload, raw body) and `GET /assets/{id}` (public download,
cached for a year).
"""

from __future__ import annotations

import hashlib

import pytest
from httpx import AsyncClient

from app.application.assets.upload_asset import MAX_ASSET_BYTES

from .support import API

UPLOAD = f"{API}/admin/assets"
PNG = b"\x89PNG\r\n\x1a\n" + b"\x01" * 64
WEBP = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x02" * 64


async def upload(client: AsyncClient, headers: dict[str, str], data: bytes, content_type: str = "image/png"):
    return await client.post(UPLOAD, headers={**headers, "Content-Type": content_type}, content=data)


# --- Upload ----------------------------------------------------------------------------------


async def test_admin_uploads_an_image_and_gets_its_content_hash(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await upload(client, admin_headers, PNG)

    assert response.status_code == 201
    assert response.json() == {
        "id": hashlib.sha256(PNG).hexdigest(),
        "content_type": "image/png",
        "size": len(PNG),
    }


async def test_uploading_the_same_image_twice_returns_the_same_id(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    first = await upload(client, admin_headers, WEBP, "image/webp")
    second = await upload(client, admin_headers, WEBP, "image/webp")

    assert first.status_code == second.status_code == 201
    assert first.json() == second.json()


async def test_type_comes_from_the_bytes_not_the_header(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await upload(client, admin_headers, WEBP, "image/png")

    assert response.json()["content_type"] == "image/webp"


@pytest.mark.parametrize(
    "data",
    [
        b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>",
        b"<!doctype html><p>hi</p>",
        b"GIF89a" + b"\x00" * 16,
    ],
)
async def test_non_image_uploads_are_refused(
    client: AsyncClient, admin_headers: dict[str, str], data: bytes
) -> None:
    response = await upload(client, admin_headers, data)

    assert response.status_code == 415
    assert response.json() == {"detail": "Only PNG, JPEG and WebP images are accepted."}


async def test_an_empty_upload_is_refused(client: AsyncClient, admin_headers: dict[str, str]) -> None:
    assert (await upload(client, admin_headers, b"")).status_code == 422


async def test_an_image_over_2_mb_is_refused(client: AsyncClient, admin_headers: dict[str, str]) -> None:
    too_big = PNG + b"\x00" * (MAX_ASSET_BYTES - len(PNG) + 1)

    response = await upload(client, admin_headers, too_big)

    assert response.status_code == 413
    assert response.json() == {"detail": "Images must be at most 2 MB."}


async def test_an_image_of_exactly_2_mb_is_accepted(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    exactly = PNG + b"\x00" * (MAX_ASSET_BYTES - len(PNG))

    assert (await upload(client, admin_headers, exactly)).status_code == 201


async def test_participants_cannot_upload(client: AsyncClient, create_participant) -> None:
    headers = await create_participant("alice")

    assert (await upload(client, headers, PNG)).status_code == 403


async def test_upload_requires_authentication(client: AsyncClient) -> None:
    assert (await upload(client, {}, PNG)).status_code == 401


# --- Download --------------------------------------------------------------------------------


async def test_anyone_can_download_an_image_and_cache_it_for_a_year(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    asset_id = (await upload(client, admin_headers, PNG)).json()["id"]

    response = await client.get(f"{API}/assets/{asset_id}")  # no token

    assert response.status_code == 200
    assert response.content == PNG
    assert response.headers["content-type"] == "image/png"
    assert response.headers["cache-control"] == "public, max-age=31536000, immutable"
    assert response.headers["etag"] == f'"{asset_id}"'
    assert response.headers["x-content-type-options"] == "nosniff"


async def test_a_cached_copy_is_confirmed_with_304(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    asset_id = (await upload(client, admin_headers, PNG)).json()["id"]

    response = await client.get(f"{API}/assets/{asset_id}", headers={"If-None-Match": f'"{asset_id}"'})

    assert response.status_code == 304
    assert response.content == b""


async def test_unknown_image_is_404(client: AsyncClient) -> None:
    response = await client.get(f"{API}/assets/{'0' * 64}")

    assert response.status_code == 404
    assert response.json() == {"detail": "Asset not found."}


@pytest.mark.parametrize("bad_id", ["abc", "G" * 64, "../" + "a" * 61])
async def test_malformed_ids_are_rejected(client: AsyncClient, bad_id: str) -> None:
    assert (await client.get(f"{API}/assets/{bad_id}")).status_code in (404, 422)
