"""Health endpoints.

Two distinct checks, following Kubernetes conventions:

- /healthz  (liveness):  "is the process up?"  -> if this fails, restart the pod.
- /readyz   (readiness): "can it serve traffic?" -> if this fails, stop routing
  traffic but DON'T restart.

Readiness now verifies PostgreSQL. As we add more dependencies in later milestones,
each gets a check registered here, and /readyz reports per-dependency status. When any
dependency is unavailable, /readyz returns HTTP 503 so orchestrators stop routing traffic
(without restarting the pod).
"""

from fastapi import APIRouter, Response, status
from pydantic import BaseModel

from app.core.config import Settings, get_settings
from app.infrastructure.db.engine import check_database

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
async def readyz(response: Response) -> ReadinessResponse:
    """Readiness: ready to serve traffic.

    Verifies each external dependency. Currently just PostgreSQL; more are appended as
    they are introduced. Returns HTTP 503 when any dependency is unavailable so that
    orchestrators route traffic away until the service is genuinely usable.
    """
    db_ok = await check_database()
    checks: dict[str, str] = {"postgres": "ok" if db_ok else "unavailable"}

    all_ok = all(v == "ok" for v in checks.values())
    if not all_ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return ReadinessResponse(status="ok" if all_ok else "degraded", checks=checks)
