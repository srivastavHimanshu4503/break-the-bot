"""Application configuration.

Centralizes ALL configuration in one typed, validated object loaded from the
environment (12-factor). Nothing else in the codebase reads os.environ directly;
everyone imports `get_settings()`. This is the single source of truth for config.
"""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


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

    # --- CORS (frontend origin allow-list) ---
    cors_origins: list[str] = Field(default=["http://localhost:3000"])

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

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance.

    Cached so the .env file is parsed once per process. Use this as a FastAPI
    dependency (`Depends(get_settings)`) so tests can override it cleanly.
    """
    return Settings()
