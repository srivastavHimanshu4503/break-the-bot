"""Application configuration.

Centralizes ALL configuration in one typed, validated object loaded from the
environment (12-factor). Nothing else in the codebase reads os.environ directly;
everyone imports `get_settings()`. This is the single source of truth for config.
"""

from functools import lru_cache

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.constants import (
    DEFAULT_CHAT_RATE_LIMIT_REQUESTS,
    DEFAULT_CHAT_RATE_LIMIT_WINDOW_SECONDS,
)

# Sentinel value: acceptable for local dev, rejected in production by the validator below.
_DEV_JWT_SECRET = "dev-insecure-secret-change-me"


class Settings(BaseSettings):
    """Strongly-typed settings, populated from environment variables / .env.

    Pydantic validates types and ranges at startup, so a misconfigured
    deployment fails fast and loudly instead of at the first request.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",  # ignore unknown env vars (future milestones add more)
    )

    # --- Application ---
    app_name: str = Field(default="break-the-bot-backend")
    environment: str = Field(default="development")  # development | staging | production
    api_v1_prefix: str = Field(default="/api/v1")

    # --- Server ---
    host: str = Field(default="0.0.0.0")
    port: int = Field(default=8000, ge=1, le=65535)

    # --- Logging ---
    log_level: str = Field(default="INFO")  # DEBUG | INFO | WARNING | ERROR
    log_json: bool = Field(default=True)  # structured JSON logs (set false for pretty local logs)

    # --- CORS (frontend origin allow-list; optional regex for extra origins) ---
    cors_origins: list[str] = Field(default=["http://localhost:3001"])
    cors_origin_regex: str | None = Field(default=None)

    # --- Database (PostgreSQL via SQLAlchemy async) ---
    # MUST use the async driver scheme: postgresql+asyncpg://
    # Host is "localhost" for local dev and "postgres" (the compose service name)
    # inside Docker — set the real value in .env.
    database_url: str = Field(
        default="postgresql+asyncpg://btb:btb@localhost:5432/btb"
    )
    # Connection pool tuning. The pool keeps warm connections so we don't pay
    # connection-setup cost on every request.
    db_pool_size: int = Field(default=5, ge=1)        # steady-state connections kept open
    db_max_overflow: int = Field(default=10, ge=0)    # extra connections allowed under burst
    db_pool_pre_ping: bool = Field(default=True)      # check a connection is alive before use
    db_echo: bool = Field(default=False)              # log all SQL (noisy; dev-only debugging)

    # --- Authentication (JWT access tokens — see ADR-0007) ---
    # Secret used to sign access tokens. The dev default keeps the stack runnable locally
    # but is REJECTED in production by the validator below (fail fast).
    jwt_secret_key: str = Field(default=_DEV_JWT_SECRET)
    jwt_algorithm: str = Field(default="HS256")
    # Access-token lifetime. 12h comfortably covers an internal event; no refresh tokens
    # are issued (ADR-0007).
    access_token_expire_minutes: int = Field(default=720, ge=1)

    # --- LLM provider (Milestone 0.5 — see ADR-0006) ---
    # Which provider implementation to use: "ollama", "groq", "deepinfra", "fallback"
    # (DeepInfra -> Groq -> Ollama), or "scripted" (deterministic, test environments only;
    # rejected in production).
    llm_provider: str = Field(default="ollama")
    # Base URL of the Ollama server. "ollama" (the compose service) inside Docker;
    # "localhost" when running Ollama directly on the host.
    ollama_base_url: str = Field(default="http://localhost:11434")
    # Default model used for tiers that don't override it.
    ollama_model: str = Field(default="llama3.2")
    # Timeout (seconds) for a single LLM request.
    llm_request_timeout_seconds: float = Field(default=60.0, gt=0)
    # Test-only: how long the scripted provider waits before replying (load rehearsal).
    scripted_latency_seconds: float = Field(default=0.0, ge=0, le=60)
    
    # --- Groq ---
    groq_api_key: str = Field(default="")
    groq_base_url: str = Field(default="https://api.groq.com/openai/v1")
    groq_model: str = Field(default="llama-3.3-70b-versatile")

    # --- DeepInfra ---
    deepinfra_api_key: str = Field(default="")
    deepinfra_base_url: str = Field(default="https://api.deepinfra.com/v1/openai")
    deepinfra_model: str = Field(default="meta-llama/Llama-3.3-70B-Instruct-Turbo")
    deepinfra_prompt_caching: bool = Field(default=True)

    # --- Chat Rate Limiting (Phase 6) ---
    chat_rate_limit_requests: int = Field(default=DEFAULT_CHAT_RATE_LIMIT_REQUESTS, ge=1)
    chat_rate_limit_window_seconds: int = Field(default=DEFAULT_CHAT_RATE_LIMIT_WINDOW_SECONDS, ge=1)

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"

    @model_validator(mode="after")
    def _reject_insecure_production_secret(self) -> "Settings":
        """Fail fast at startup if production is left with the dev signing secret."""
        if self.is_production and self.jwt_secret_key == _DEV_JWT_SECRET:
            raise ValueError(
                "JWT_SECRET_KEY must be set to a strong, unique value in production "
                "(generate one with: openssl rand -hex 32)."
            )
        return self

    @model_validator(mode="after")
    def _reject_test_only_llm_provider_in_production(self) -> "Settings":
        """Fail fast at startup if production is configured with the scripted test model,
        which would make every tier's assistant a canned echo."""
        if self.is_production and self.llm_provider.lower() == "scripted":
            raise ValueError(
                "LLM_PROVIDER=scripted is a deterministic test provider and must not be "
                "used in production."
            )
        return self


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance.

    Cached so the .env file is parsed once per process. Use this as a FastAPI
    dependency (`Depends(get_settings)`) so tests can override it cleanly.
    """
    return Settings()
