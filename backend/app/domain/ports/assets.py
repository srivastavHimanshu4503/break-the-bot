"""Port for storing and reading event assets (images). See ADR-0014."""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime
from typing import Protocol

from app.domain.entities.asset import Asset, AssetCleanup, AssetContent


class AssetRepository(Protocol):
    async def save(self, *, asset_id: str, content_type: str, data: bytes) -> Asset:
        """Store the bytes under `asset_id` (their SHA-256). Saving bytes that are already
        stored is a no-op that returns the existing asset. Does not commit."""
        ...

    async def get_content(self, asset_id: str) -> AssetContent | None: ...

    async def existing_ids(self, asset_ids: Iterable[str]) -> set[str]:
        """Return the subset of `asset_ids` that are stored."""
        ...

    async def delete_unreferenced(self, *, keep: set[str], uploaded_before: datetime) -> AssetCleanup:
        """Delete every asset whose id is not in `keep` and that was uploaded before
        `uploaded_before`. Returns how many were deleted and their total size. Does not commit."""
        ...
