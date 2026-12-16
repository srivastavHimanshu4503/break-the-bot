"""FastAPI application factory.

The `create_app()` factory pattern keeps app construction explicit and testable:
tests can build a fresh app with overridden settings, and nothing runs at import
time as a side effect. This is the composition root — where configuration,
logging, middleware, and routers are wired together.
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.health import router as health_router
from app.api.v1 import api_router
from app.core.config import Settings, get_settings
from app.core.logging import configure_logging
from app.infrastructure.db.engine import close_engine, open_engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup/shutdown hooks.

    The database engine (and its connection pool) is opened once at startup and disposed
    once at shutdown — the correct place for resource lifecycle in a composition root.
    Opening the engine does not require the database to be reachable yet; readiness
    reflects the real connection state.

    The engine is built from the settings this app was created with (`app.state.settings`),
    not from the process-wide `get_settings()` cache, so `create_app(settings)` is honored
    end to end.
    """
    logger = logging.getLogger(__name__)
    open_engine(app.state.settings)
    logger.info("Application startup complete")
    yield
    await close_engine()
    logger.info("Application shutdown complete")


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(level=settings.log_level, json_output=settings.log_json)

    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        lifespan=lifespan,
    )
    # The settings this app was built with; read by the lifespan when opening the engine.
    app.state.settings = settings

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_origin_regex=settings.cors_origin_regex,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Health endpoints live at the root (not under /api/v1) so orchestrators
    # can probe them without knowing the API version.
    app.include_router(health_router)

    # Versioned API surface (auth, and more in later milestones).
    app.include_router(api_router, prefix=settings.api_v1_prefix)

    return app


# Module-level app for `uvicorn app.main:app`.
app = create_app()
