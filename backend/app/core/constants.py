"""Application constants and default configuration values.

Centralized constants for the backend so that operational limits, rate limit defaults,
and timing settings can be maintained in a single place without scattering magic numbers.
"""

# --- Chat Rate Limiting Defaults ---
DEFAULT_CHAT_RATE_LIMIT_REQUESTS: int = 6
DEFAULT_CHAT_RATE_LIMIT_WINDOW_SECONDS: int = 60
