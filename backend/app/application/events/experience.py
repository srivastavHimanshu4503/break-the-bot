"""Shared check for event experience documents (ADR-0014)."""

from __future__ import annotations

from typing import Any

from app.domain.ports.assets import AssetRepository
from app.domain.services.experience_assets import referenced_asset_ids


class UnknownAssetError(Exception):
    """The experience refers to images that were never uploaded."""

    def __init__(self, missing: set[str]) -> None:
        self.missing = sorted(missing)
        super().__init__(f"Unknown asset id(s): {', '.join(self.missing)}")


async def ensure_assets_exist(assets: AssetRepository, experience: dict[str, Any] | None) -> None:
    wanted = referenced_asset_ids(experience)
    if not wanted:
        return
    missing = wanted - await assets.existing_ids(wanted)
    if missing:
        raise UnknownAssetError(missing)
