"""Role value object: the authorization role of a user."""

from __future__ import annotations

from enum import Enum


class Role(str, Enum):
    """A user is either a competition participant or an administrator.

    Subclassing `str` makes the enum trivially serializable and storable as its value.
    """

    PARTICIPANT = "participant"
    ADMIN = "admin"
