"""Asset ORM model: the `assets` table (ADR-0014).

Uploaded images for experience packs, keyed by the SHA-256 of their bytes. Rows are
immutable: the same id always has the same bytes.
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import CHAR, CheckConstraint, DateTime, Integer, LargeBinary, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.base import Base


class AssetModel(Base):
    __tablename__ = "assets"
    __table_args__ = (
        CheckConstraint(
            "content_type IN ('image/png', 'image/jpeg', 'image/webp')",
            name="ck_assets_content_type",
        ),
        CheckConstraint("size > 0", name="ck_assets_size_positive"),
    )

    id: Mapped[str] = mapped_column(CHAR(64), primary_key=True)
    content_type: Mapped[str] = mapped_column(String(20), nullable=False)
    size: Mapped[int] = mapped_column(Integer, nullable=False)
    data: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
