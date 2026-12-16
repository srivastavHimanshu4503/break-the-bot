"""Image types accepted for event assets (ADR-0014).

The type is decided from the file's leading bytes ("magic numbers"), never from a file name
or a client-supplied Content-Type, so a renamed HTML or SVG file cannot be stored as an image.
SVG is deliberately not accepted: it can carry script.
"""

from __future__ import annotations

PNG = "image/png"
JPEG = "image/jpeg"
WEBP = "image/webp"

ALLOWED_IMAGE_TYPES: frozenset[str] = frozenset({PNG, JPEG, WEBP})


def detect_image_type(data: bytes) -> str | None:
    """Return the MIME type of a PNG, JPEG or WebP image, or None for anything else."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return PNG
    if data.startswith(b"\xff\xd8\xff"):
        return JPEG
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return WEBP
    return None
