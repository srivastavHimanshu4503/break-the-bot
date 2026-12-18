"""Argon2 implementation of the PasswordHasher port.

`argon2-cffi` is imported only here. Argon2 is memory-hard and salts every hash with a
random value, so two hashes of the same password differ; the salt and parameters are
embedded in the output string and read back by `verify`.
"""

from __future__ import annotations

import threading

from argon2 import PasswordHasher as _Argon2Hasher
from argon2.exceptions import InvalidHash, VerificationError, VerifyMismatchError


# Each hash or check takes about 65 ms of CPU on 4 threads and 64 MiB of memory (library
# defaults). Callers run it in worker threads, so without a cap a burst of logins at the start
# of an event would run dozens at once: 50 logins need about 3.2 GB and starve the event loop
# of CPU (found by tests/load/rehearsal.py). With the cap, extra logins wait their turn in
# their worker thread, and hashing never holds more than 4 x 64 MiB. Shared by every instance,
# because a hasher is created per request.
MAX_CONCURRENT_HASHES = 4
_hash_slots = threading.BoundedSemaphore(MAX_CONCURRENT_HASHES)


class Argon2PasswordHasher:
    """Concrete PasswordHasher backed by Argon2 (argon2-cffi)."""

    def __init__(self) -> None:
        # Library defaults are sensible, modern Argon2id parameters.
        self._hasher = _Argon2Hasher()

    def hash_password(self, plain_password: str) -> str:
        with _hash_slots:
            return self._hasher.hash(plain_password)

    def verify_password(self, plain_password: str, password_hash: str) -> bool:
        """Return True only if the password matches the hash; never raise on a bad match."""
        try:
            with _hash_slots:
                return self._hasher.verify(password_hash, plain_password)
        except (VerifyMismatchError, VerificationError, InvalidHash):
            return False
