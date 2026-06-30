"""JWT implementation of the TokenService port.

PyJWT is imported only here. Tokens carry exactly the claims the architecture requires
(ADR-0007): `sub` (user id), `username`, `role`, `iat`, `exp`. The signing secret,
algorithm, and expiry are injected (sourced from Settings in the composition root) — never
hardcoded. Verification translates every PyJWT error into the domain's `InvalidTokenError`
and returns a domain `TokenPayload`, so no library type ever leaves this adapter.

IMPORTANT (ADR-0007): the `role` claim is INFORMATIONAL ONLY. The database is the single
source of truth for authorization. Callers must load the user from the database using
`sub` and base every authorization/state decision on that record — never on the token's
`role` claim — so role changes and account disable/lock take effect on the next request.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import jwt

from app.domain.ports.security import InvalidTokenError
from app.domain.value_objects.role import Role
from app.domain.value_objects.token_payload import TokenPayload

_REQUIRED_CLAIMS = ("sub", "username", "role", "iat", "exp")


class JwtTokenService:
    """Concrete TokenService backed by JWT (PyJWT)."""

    def __init__(self, secret_key: str, algorithm: str, access_token_expire_minutes: int) -> None:
        self._secret_key = secret_key
        self._algorithm = algorithm
        self._expire_minutes = access_token_expire_minutes

    def create_access_token(self, *, subject: str, username: str, role: Role) -> str:
        now = datetime.now(timezone.utc)
        claims = {
            "sub": subject,
            "username": username,
            "role": role.value,
            "iat": now,
            "exp": now + timedelta(minutes=self._expire_minutes),
        }
        return jwt.encode(claims, self._secret_key, algorithm=self._algorithm)

    def verify_access_token(self, token: str) -> TokenPayload:
        try:
            claims = jwt.decode(
                token,
                self._secret_key,
                algorithms=[self._algorithm],
                options={"require": list(_REQUIRED_CLAIMS)},
            )
        except jwt.ExpiredSignatureError as exc:
            raise InvalidTokenError("Access token has expired.") from exc
        except jwt.InvalidTokenError as exc:  # base class: bad signature, malformed, etc.
            raise InvalidTokenError("Access token is invalid.") from exc

        try:
            role = Role(claims["role"])
        except ValueError as exc:
            raise InvalidTokenError("Access token has an unknown role.") from exc

        return TokenPayload(
            subject=claims["sub"],
            username=claims["username"],
            role=role,
            issued_at=datetime.fromtimestamp(claims["iat"], tz=timezone.utc),
            expires_at=datetime.fromtimestamp(claims["exp"], tz=timezone.utc),
        )
