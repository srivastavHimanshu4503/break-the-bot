"""Which uploaded assets an experience document refers to (ADR-0014).

An experience refers to images by asset id in two places: `branding.logo` and each
`prologueSlides[].image`. Saving an event checks that every one of them is uploaded.
"""

from __future__ import annotations

from typing import Any


def referenced_asset_ids(experience: dict[str, Any] | None) -> set[str]:
    if not experience:
        return set()
    ids: set[str] = set()
    branding = experience.get("branding") or {}
    if isinstance(branding, dict) and isinstance(branding.get("logo"), str):
        ids.add(branding["logo"])
    for slide in experience.get("prologueSlides") or []:
        if isinstance(slide, dict) and isinstance(slide.get("image"), str):
            ids.add(slide["image"])
    return ids
