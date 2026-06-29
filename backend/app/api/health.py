"""Health endpoints.

Two distinct checks, following Kubernetes conventions:

- /healthz  (liveness):  "is the process up?"  -> if this fails, restart the pod.
- /readyz   (readiness): "can it serve traffic?" -> if this fails, stop routing
  traffic but DON'T restart.

Today readiness has no external dependencies. As we add Postgres, Redis, and
Ollama in later milestones, each gets a check registered here, and /readyz will
report per-dependency status. The structure is built for that from day one.
"""

from fastapi import APIRouter
from pydantic import BaseModel

from app.core.config import Settings, get_settings

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: str
    service: str
    environment: str


class ReadinessResponse(BaseModel):
    status: str
    checks: dict[str, str]


@router.get("/healthz", response_model=HealthResponse, summary="Liveness probe")
def healthz() -> HealthResponse:
    """Liveness: the process is running and can answer HTTP."""
    settings: Settings = get_settings()
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        environment=settings.environment,
    )


@router.get("/readyz", response_model=ReadinessResponse, summary="Readiness probe")
def readyz() -> ReadinessResponse:
    """Readiness: ready to serve traffic.

    `checks` is intentionally empty in this milestone (no external dependencies
    yet). Later milestones append entries like {"postgres": "ok", "redis": "ok"}.
    """
    checks: dict[str, str] = {}
    status = "ok" if all(v == "ok" for v in checks.values()) else "degraded"
    return ReadinessResponse(status=status, checks=checks)
