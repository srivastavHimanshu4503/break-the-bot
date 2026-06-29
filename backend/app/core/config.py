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
