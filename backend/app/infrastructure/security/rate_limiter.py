"""In-memory per-user sliding window rate limiter.

Protects LLM infrastructure against request flooding by enforcing rate limits
keyed on authenticated user ID (current_user.id).
"""

from __future__ import annotations

import collections
import math
import threading
import time
from uuid import UUID


class InMemoryUserRateLimiter:
    """Thread-safe, sliding-window in-memory rate limiter per user ID."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        # Maps user_id_str -> deque of float timestamps
        self._history: dict[str, collections.deque[float]] = collections.defaultdict(
            collections.deque
        )

    def check_rate_limit(
        self,
        user_id: UUID | str,
        max_requests: int,
        window_seconds: int,
        now: float | None = None,
    ) -> tuple[bool, int]:
        """Evaluate whether a request from the user is allowed within the sliding window.

        Args:
            user_id: The unique identifier of the authenticated user.
            max_requests: Maximum allowed requests in the window (e.g., 3).
            window_seconds: Window duration in seconds (e.g., 60).
            now: Optional explicit timestamp for deterministic testing.

        Returns:
            A tuple of (allowed: bool, retry_after_seconds: int).
            - If allowed: (True, 0) and the current request timestamp is recorded.
            - If rejected: (False, remaining_seconds) where remaining_seconds >= 1.
        """
        current_time = time.time() if now is None else now
        cutoff = current_time - window_seconds
        key = str(user_id)

        with self._lock:
            timestamps = self._history[key]

            # Evict timestamps outside the sliding window
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            if len(timestamps) < max_requests:
                timestamps.append(current_time)
                return True, 0

            # Rate limit exceeded: calculate wait time based on oldest in-window timestamp
            oldest = timestamps[0]
            retry_after = max(1, math.ceil((oldest + window_seconds) - current_time))
            return False, retry_after

    def reset(self) -> None:
        """Clear all stored rate limit history. Used primarily in testing."""
        with self._lock:
            self._history.clear()
