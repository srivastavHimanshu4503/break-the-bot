"""Admin asset upload and clean-up (/api/v1/admin/assets). Admin-only. See ADR-0014.

The request body is the raw image bytes (no multipart), so no upload library is needed.
The body is read in chunks and rejected as soon as it passes the size limit.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel

from app.api.dependencies import (
    get_delete_unused_assets_use_case,
    get_upload_asset_use_case,
    require_admin,
)
from app.application.assets.delete_unused_assets import UPLOAD_GRACE_PERIOD, DeleteUnusedAssets
from app.application.assets.upload_asset import (
    MAX_ASSET_BYTES,
    AssetTooLargeError,
    EmptyAssetError,
    UnsupportedAssetTypeError,
    UploadAsset,
)

router = APIRouter(dependencies=[Depends(require_admin)])


class AssetCleanupResponse(BaseModel):
    deleted: int
    freed_bytes: int


class AssetResponse(BaseModel):
    id: str
    content_type: str
    size: int


_TOO_LARGE = f"Images must be at most {MAX_ASSET_BYTES // (1024 * 1024)} MB."

_IMAGE_BODY = {"schema": {"type": "string", "format": "binary"}}


async def _read_body(request: Request, limit: int) -> bytes:
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > limit:
        raise HTTPException(status_code=status.HTTP_413_CONTENT_TOO_LARGE, detail=_TOO_LARGE)
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > limit:
            raise HTTPException(status_code=status.HTTP_413_CONTENT_TOO_LARGE, detail=_TOO_LARGE)
    return bytes(body)


@router.post(
    "/assets",
    response_model=AssetResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload an image (PNG, JPEG or WebP, raw body, at most 2 MB)",
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {"image/png": _IMAGE_BODY, "image/jpeg": _IMAGE_BODY, "image/webp": _IMAGE_BODY},
        }
    },
)
async def upload_asset(
    request: Request,
    use_case: UploadAsset = Depends(get_upload_asset_use_case),
) -> AssetResponse:
    data = await _read_body(request, MAX_ASSET_BYTES)
    try:
        asset = await use_case.execute(data)
    except EmptyAssetError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)) from exc
    except AssetTooLargeError as exc:
        raise HTTPException(status_code=status.HTTP_413_CONTENT_TOO_LARGE, detail=_TOO_LARGE) from exc
    except UnsupportedAssetTypeError as exc:
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail=str(exc)) from exc
    return AssetResponse(id=asset.id, content_type=asset.content_type, size=asset.size)


@router.post(
    "/assets/cleanup",
    response_model=AssetCleanupResponse,
    summary=(
        "Delete uploaded images that no event uses (images uploaded in the last "
        f"{int(UPLOAD_GRACE_PERIOD.total_seconds() // 3600)} hours are kept)"
    ),
)
async def delete_unused_assets(
    use_case: DeleteUnusedAssets = Depends(get_delete_unused_assets_use_case),
) -> AssetCleanupResponse:
    result = await use_case.execute()
    return AssetCleanupResponse(deleted=result.deleted, freed_bytes=result.freed_bytes)
