"""Security ports (interfaces): password hashing and access-token issuance/verification.

The application depends on these abstractions; concrete implementations live in
infrastructure — an **Argon2** password hasher and a **JWT** token service. This keeps the
hashing and JWT libraries entirely out of business logic (recorded decisions: Argon2 behind
the port; access-token-only JWT per ADR-0007). Verification returns a domain `TokenPayload`
value object, never a library type or raw dict.
"""

from __future__ import annotations

from typing import Protocol

from app.domain.value_objects.role import Role
from app.domain.value_objects.token_payload import TokenPayload


class InvalidTokenError(Exception):
    """Raised by a TokenService when a token is invalid, expired, tampered, or malformed.

    A domain-level error so callers never need to catch library-specific exceptions.
    """


class PasswordHasher(Protocol):
    """Hashes and verifies passwords. The concrete algorithm (Argon2) is an
    infrastructure detail and never leaks into application logic."""

    def hash_password(self, plain_password: str) -> str: ...

    def verify_password(self, plain_password: str, password_hash: str) -> bool: ...


class TokenService(Protocol):
    """Issues and verifies stateless access tokens.

    The `role` carried in the token (and surfaced on `TokenPayload`) is informational only.
    Per ADR-0007 the database is the source of truth: callers identify the user via the
    token's subject, then load and authorize against the current database record.
    """

    def create_access_token(self, *, subject: str, username: str, role: Role) -> str:
        """Issue a signed access token for the given identity."""
        ...

    def verify_access_token(self, token: str) -> TokenPayload:
        """Validate a token and return its payload.

        Raises `InvalidTokenError` if the token is expired, tampered, has a bad signature,
        or is otherwise invalid.
        """
        ...
