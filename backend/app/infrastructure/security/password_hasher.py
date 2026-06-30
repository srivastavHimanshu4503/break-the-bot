"""Argon2 implementation of the PasswordHasher port.

`argon2-cffi` is imported only here. Argon2 is memory-hard and salts every hash with a
random value, so two hashes of the same password differ; the salt and parameters are
embedded in the output string and read back by `verify`.
"""

from __future__ import annotations

from argon2 import PasswordHasher as _Argon2Hasher
from argon2.exceptions import InvalidHash, VerificationError, VerifyMismatchError


class Argon2PasswordHasher:
    """Concrete PasswordHasher backed by Argon2 (argon2-cffi)."""

    def __init__(self) -> None:
        # Library defaults are sensible, modern Argon2id parameters.
        self._hasher = _Argon2Hasher()

    def hash_password(self, plain_password: str) -> str:
        return self._hasher.hash(plain_password)

    def verify_password(self, plain_password: str, password_hash: str) -> bool:
        """Return True only if the password matches the hash; never raise on a bad match."""
        try:
            return self._hasher.verify(password_hash, plain_password)
        except (VerifyMismatchError, VerificationError, InvalidHash):
            return False
