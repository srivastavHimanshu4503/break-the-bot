"""TokenPayload value object.

The validated, decoded contents of an access token, expressed as a domain type. The rest
of the application depends on THIS object — never on PyJWT types or raw claim dicts — so
the JWT library stays entirely inside the TokenService adapter and a future change of token
implementation does not ripple outward.

Mirrors the token's claims (ADR-0007): subject (the user id), username, role, plus the
issued-at and expiry timestamps.

NOTE (ADR-0007): `role` here is INFORMATIONAL ONLY. Authorization must use the current
database record loaded via `subject`, never this value — so an admin changing a role or
disabling an account takes effect immediately on the next request.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from app.domain.value_objects.role import Role


@dataclass(frozen=True)
class TokenPayload:
    subject: str  # the user id, as a string (JWT "sub")
    username: str
    role: Role
    issued_at: datetime
    expires_at: datetime
