"""API v1 router aggregator.

Collects all v1 sub-routers. Mounted in the app factory under the configured
`api_v1_prefix` (e.g. /api/v1).
"""

from fastapi import APIRouter

from app.api.v1.admin_assets import router as admin_assets_router
from app.api.v1.admin_conversations import router as admin_conversations_router
from app.api.v1.admin_events import router as admin_events_router
from app.api.v1.admin_leaderboard import router as admin_leaderboard_router
from app.api.v1.admin_stats import router as admin_stats_router
from app.api.v1.admin_tiers import router as admin_tiers_router
from app.api.v1.admin_users import router as admin_users_router
from app.api.v1.assets import router as assets_router
from app.api.v1.auth import router as auth_router
from app.api.v1.events import router as events_router
from app.api.v1.experience import router as experience_router
from app.api.v1.leaderboard import router as leaderboard_router
from app.api.v1.me import router as me_router
from app.api.v1.tiers import router as tiers_router

api_router = APIRouter()
api_router.include_router(auth_router, prefix="/auth", tags=["auth"])
api_router.include_router(me_router, prefix="/me", tags=["me"])
api_router.include_router(admin_users_router, prefix="/admin", tags=["admin"])
api_router.include_router(admin_events_router, prefix="/admin", tags=["admin"])
api_router.include_router(admin_tiers_router, prefix="/admin", tags=["admin"])
api_router.include_router(admin_leaderboard_router, prefix="/admin", tags=["admin"])
api_router.include_router(admin_conversations_router, prefix="/admin", tags=["admin"])
api_router.include_router(admin_stats_router, prefix="/admin", tags=["admin"])
api_router.include_router(events_router, prefix="/event", tags=["event"])
api_router.include_router(tiers_router, prefix="/tiers", tags=["tiers"])
api_router.include_router(leaderboard_router, prefix="/leaderboard", tags=["leaderboard"])
api_router.include_router(admin_assets_router, prefix="/admin", tags=["admin"])
api_router.include_router(assets_router, prefix="/assets", tags=["assets"])
api_router.include_router(experience_router, prefix="/experience", tags=["experience"])
