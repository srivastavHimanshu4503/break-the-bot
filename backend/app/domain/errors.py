"""Domain-level errors shared across layers.

These express business-rule violations in domain terms. They live in the domain so both the
application (which pre-checks for a friendly message) and infrastructure adapters (which
translate a DB unique-constraint violation into the same error) can raise them without
crossing layer boundaries — infrastructure depends inward on the domain, never on application.
"""

from __future__ import annotations


class DisplayNameAlreadyExistsError(Exception):
    """Raised when a display name is already taken by another user (case-insensitive)."""


class InvalidDisplayNameError(Exception):
    """Raised when a display name is blank after normalization (e.g. whitespace-only input)."""


class AdminAlreadyExistsError(Exception):
    """Raised when creating an administrator but one already exists (single-admin rule)."""


class TierObjectiveMissingError(Exception):
    """Raised when a tier exists but has no objective row.

    Every tier is created with exactly one objective (`add_tier`), enforced by the schema
    (`objectives.tier_id` is NOT NULL UNIQUE, 1:1 cascade). Hitting this signals database
    corruption, not a normal 'not found' case, so it must fail loudly rather than silently."""
