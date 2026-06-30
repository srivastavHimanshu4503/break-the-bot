"""API v1 router aggregator.

Collects all v1 sub-routers. Mounted in the app factory under the configured
`api_v1_prefix` (e.g. /api/v1).
"""

from fastapi import APIRouter

from app.api.v1.auth import router as auth_router

api_router = APIRouter()
api_router.include_router(auth_router, prefix="/auth", tags=["auth"])
