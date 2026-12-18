"""Unit tests for the Argon2 adapter: correctness and the cap on concurrent hashing."""

from __future__ import annotations

import threading
import time
from concurrent.futures import ThreadPoolExecutor

from app.infrastructure.security import password_hasher as module
from app.infrastructure.security.password_hasher import Argon2PasswordHasher


def test_hash_then_verify() -> None:
    hasher = Argon2PasswordHasher()
    stored = hasher.hash_password("correct horse")

    assert hasher.verify_password("correct horse", stored)
    assert not hasher.verify_password("wrong", stored)
    assert not hasher.verify_password("correct horse", "not-a-hash")


class SlowRecordingArgon2:
    """Stands in for argon2's hasher and records how many calls overlap."""

    def __init__(self) -> None:
        self.active = 0
        self.peak = 0
        self._lock = threading.Lock()

    def _work(self) -> None:
        with self._lock:
            self.active += 1
            self.peak = max(self.peak, self.active)
        time.sleep(0.02)
        with self._lock:
            self.active -= 1

    def verify(self, password_hash: str, plain: str) -> bool:
        self._work()
        return True

    def hash(self, plain: str) -> str:
        self._work()
        return "hash"


def test_concurrent_hashing_is_capped_across_instances() -> None:
    # Regression: a login burst ran dozens of Argon2 checks at once (CPU starvation and
    # 64 MiB each). Hashers are created per request, so the cap must be shared.
    fake = SlowRecordingArgon2()
    hashers = []
    for _ in range(20):
        hasher = Argon2PasswordHasher()
        hasher._hasher = fake
        hashers.append(hasher)

    with ThreadPoolExecutor(max_workers=20) as pool:
        results = list(pool.map(lambda h: h.verify_password("pw", "stored"), hashers))
        list(pool.map(lambda h: h.hash_password("pw"), hashers))

    assert all(results)
    assert 1 < fake.peak <= module.MAX_CONCURRENT_HASHES
