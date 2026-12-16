"""Public asset download (/api/v1/assets/{asset_id}). See ADR-0014.

Public because `<img>` tags cannot send the bearer token and the login page shows the logo
before sign-in. The id is the SHA-256 of the bytes, so the response never changes and
browsers may cache it for a year without revalidating.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Path, Request, Response, status

from app.api.dependencies import get_asset_repository
from app.domain.ports.assets import AssetRepository

router = APIRouter()

IMMUTABLE_CACHE = "public, max-age=31536000, immutable"


@router.get(
    "/{asset_id}",
    summary="Download an uploaded image (public, cached for a year)",
    responses={200: {"content": {"image/png": {}, "image/jpeg": {}, "image/webp": {}}}},
    response_class=Response,
)
async def get_asset(
    request: Request,
    asset_id: str = Path(pattern=r"^[0-9a-f]{64}$"),
    assets: AssetRepository = Depends(get_asset_repository),
) -> Response:
    etag = f'"{asset_id}"'
    headers = {
        "Cache-Control": IMMUTABLE_CACHE,
        "ETag": etag,
        "X-Content-Type-Options": "nosniff",
    }
    # Content-addressed: if the browser already holds this id, it holds these bytes. Still
    # 404 for unknown ids, so a 304 never vouches for an asset that does not exist.
    content = await assets.get_content(asset_id)
    if content is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found.")
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
    return Response(content=content.data, media_type=content.content_type, headers=headers)
