"""Account status value object.

A status enum is used instead of a single `is_active` boolean so the account lifecycle can
grow without churning the schema/model later (recorded milestone decision):

- ACTIVE:   normal account; may authenticate.
- DISABLED: administratively turned off (e.g. the person left the company); cannot log in.
- LOCKED:   temporarily locked (reserved for a future lockout policy, e.g. repeated failed
            logins); cannot log in.

Only ACTIVE permits authentication. Because access tokens carry only the user id and the
user is reloaded from the database on every request (ADR-0007), moving an account to
DISABLED or LOCKED takes effect on the account's next request — no session store needed.
"""

from __future__ import annotations

from enum import Enum


class AccountStatus(str, Enum):
    ACTIVE = "active"
    DISABLED = "disabled"
    LOCKED = "locked"
