"""Security ports (interfaces): password hashing and access-token issuance/verification.

The application depends on these abstractions; concrete implementations live in
infrastructure — an **Argon2** password hasher (Phase 3) and a **JWT** token service
(Phase 4). This is precisely what keeps the hashing and JWT libraries out of business
logic (recorded decisions: Argon2 behind the port; access-token-only JWT per ADR-0007).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


class PasswordHasher(Protocol):
    """Hashes and verifies passwords. The concrete algorithm (Argon2) is an
    infrastructure detail and never leaks into application logic."""

    def hash(self, plain_password: str) -> str: ...

    def verify(self, plain_password: str, password_hash: str) -> bool: ...


@dataclass(frozen=True)
class AccessTokenPayload:
    """The decoded access-token claims the application cares about.

    Per ADR-0007 the token carries only the subject (the user id as a string); role and
    account status are loaded fresh from the database on each request.
    """

    subject: str


class TokenService(Protocol):
    """Issues and verifies stateless access tokens."""

    def create_access_token(self, subject: str) -> str: ...

    def decode_access_token(self, token: str) -> AccessTokenPayload:
        """Decode and validate a token. Implementations raise on invalid/expired tokens."""
        ...
