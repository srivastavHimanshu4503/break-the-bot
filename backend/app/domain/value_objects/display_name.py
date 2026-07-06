"""Display-name normalization (pure domain helper).

The single place that defines how a raw display name is normalized before storage and
uniqueness comparison: trim surrounding whitespace. Internal spacing is deliberately
preserved (we don't silently rewrite what the user typed). Uniqueness itself is
case-insensitive, but casing is preserved for display — the lowercasing happens only in the
comparison (the DB index / repository query), never in the stored value.

Framework-free and pure so both use cases (create, update) share one normalization rule.
"""

from __future__ import annotations


def normalize_display_name(raw: str) -> str:
    """Return the display name as it should be stored: surrounding whitespace trimmed."""
    return raw.strip()
