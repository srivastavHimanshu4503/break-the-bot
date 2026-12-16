"""Asset domain entity: an uploaded image used by an event's experience pack (ADR-0014).

Content-addressed: `id` is the lowercase hex SHA-256 of the bytes, so the same image is
stored once and its URL changes whenever its content changes.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class Asset:
    id: str  # 64 lowercase hex characters (SHA-256 of `data`)
    content_type: str
    size: int
    created_at: datetime


@dataclass(frozen=True)
class AssetContent:
    content_type: str
    data: bytes


@dataclass(frozen=True)
class AssetCleanup:
    """Result of deleting unused assets."""

    deleted: int
    freed_bytes: int
