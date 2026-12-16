"""Upload-asset use case (ADR-0014).

Accepts the raw bytes of a PNG, JPEG or WebP image up to `max_bytes`, stores it under the
SHA-256 of its content, and commits. Uploading identical bytes again returns the same asset.
"""

from __future__ import annotations

import hashlib

from app.domain.entities.asset import Asset
from app.domain.ports.assets import AssetRepository
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.value_objects.image_type import detect_image_type

MAX_ASSET_BYTES = 2 * 1024 * 1024


class AssetTooLargeError(Exception):
    pass


class UnsupportedAssetTypeError(Exception):
    pass


class EmptyAssetError(Exception):
    pass


class UploadAsset:
    def __init__(
        self, assets: AssetRepository, uow: UnitOfWork, max_bytes: int = MAX_ASSET_BYTES
    ) -> None:
        self._assets = assets
        self._uow = uow
        self._max_bytes = max_bytes

    async def execute(self, data: bytes) -> Asset:
        if not data:
            raise EmptyAssetError("The upload is empty.")
        if len(data) > self._max_bytes:
            raise AssetTooLargeError(f"Images must be at most {self._max_bytes} bytes.")
        content_type = detect_image_type(data)
        if content_type is None:
            raise UnsupportedAssetTypeError("Only PNG, JPEG and WebP images are accepted.")
        asset = await self._assets.save(
            asset_id=hashlib.sha256(data).hexdigest(), content_type=content_type, data=data
        )
        await self._uow.commit()
        return asset
