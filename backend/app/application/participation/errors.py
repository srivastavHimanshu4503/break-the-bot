"""Shared errors for the participant experience use cases."""

from __future__ import annotations


class NoLiveEventError(Exception):
    """Raised when there is no LIVE event to act on."""


class AlreadyEnrolledError(Exception):
    """Raised when a user tries to enroll in an event they've already entered."""


class NotEnrolledError(Exception):
    """Raised when a participant acts on the event without having enrolled first."""


class TierNotFoundError(Exception):
    """Raised when a tier does not exist or is not part of the live event."""


class TierLockedError(Exception):
    """Raised when a participant accesses a tier they have not unlocked."""


class HintNotFoundError(Exception):
    """Raised when a hint does not exist or does not belong to the given tier."""


class HintLockedError(Exception):
    """Raised when revealing a hint before all lower-order hints of the tier are revealed.

    Hints unlock sequentially: a hint is revealable only once every hint with a smaller
    `order` in the same tier has already been revealed by this participant."""
