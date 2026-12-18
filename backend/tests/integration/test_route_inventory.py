"""Guard: every HTTP route is known to the integration suite.

The testing policy requires integration tests for every endpoint. This test lists every
route the app serves. Adding, removing, or renaming an endpoint makes it fail until the
inventory below is updated, which is the reminder to add or change that endpoint's
integration tests in the same phase.
"""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI

# (method, path) -> the test module that covers it.
COVERED_ROUTES: dict[tuple[str, str], str] = {
    ("GET", "/healthz"): "test_health",
    ("GET", "/readyz"): "test_health",
    ("POST", "/api/v1/auth/login"): "test_auth_api",
    ("GET", "/api/v1/me"): "test_me_api",
    ("PATCH", "/api/v1/me/display-name"): "test_me_api",
    ("GET", "/api/v1/me/progress"): "test_me_api",
    ("POST", "/api/v1/admin/users"): "test_admin_users_api",
    ("GET", "/api/v1/admin/users"): "test_admin_users_api",
    ("POST", "/api/v1/admin/events"): "test_admin_events_api",
    ("GET", "/api/v1/admin/events"): "test_admin_events_api",
    ("PUT", "/api/v1/admin/events/{event_id}"): "test_admin_events_api",
    ("POST", "/api/v1/admin/events/{event_id}/activate"): "test_admin_events_api",
    ("POST", "/api/v1/admin/events/{event_id}/end"): "test_admin_events_api",
    ("POST", "/api/v1/admin/events/{event_id}/restart"): "test_admin_events_api",
    ("DELETE", "/api/v1/admin/events/{event_id}"): "test_admin_events_api",
    ("POST", "/api/v1/admin/events/{event_id}/tiers"): "test_admin_tiers_api",
    ("GET", "/api/v1/admin/events/{event_id}/tiers"): "test_admin_tiers_api",
    ("GET", "/api/v1/admin/events/{event_id}/summary"): "test_admin_tiers_api",
    ("GET", "/api/v1/admin/tiers/{tier_id}"): "test_admin_tiers_api",
    ("PUT", "/api/v1/admin/tiers/{tier_id}"): "test_admin_tiers_api",
    ("DELETE", "/api/v1/admin/tiers/{tier_id}"): "test_admin_tiers_api",
    ("POST", "/api/v1/admin/tiers/{tier_id}/hints"): "test_admin_tiers_api",
    ("GET", "/api/v1/admin/tiers/{tier_id}/hints"): "test_admin_tiers_api",
    ("PUT", "/api/v1/admin/hints/{hint_id}"): "test_admin_tiers_api",
    ("DELETE", "/api/v1/admin/hints/{hint_id}"): "test_admin_tiers_api",
    ("GET", "/api/v1/admin/leaderboard"): "test_leaderboard_api",
    ("GET", "/api/v1/admin/events/{event_id}/conversations"): "test_admin_conversations_api",
    ("GET", "/api/v1/admin/conversations/{conversation_id}"): "test_admin_conversations_api",
    ("GET", "/api/v1/admin/events/{event_id}/stats"): "test_admin_stats_api",
    ("GET", "/api/v1/event"): "test_participant_tiers_api",
    ("POST", "/api/v1/event/enter"): "test_participant_tiers_api",
    ("GET", "/api/v1/tiers"): "test_participant_tiers_api",
    ("GET", "/api/v1/tiers/{order}"): "test_participant_tiers_api",
    ("POST", "/api/v1/tiers/{tier_id}/hints/{hint_id}/reveal"): "test_participant_tiers_api",
    ("POST", "/api/v1/tiers/{order}/chat"): "test_chat_api",
    ("POST", "/api/v1/tiers/{order}/conversation/reset"): "test_conversation_reset_api",
    ("POST", "/api/v1/tiers/{order}/submit"): "test_flag_submission_api",
    ("GET", "/api/v1/leaderboard"): "test_leaderboard_api",
    ("POST", "/api/v1/admin/assets"): "test_assets_api",
    ("POST", "/api/v1/admin/assets/cleanup"): "test_asset_cleanup_api",
    ("GET", "/api/v1/assets/{asset_id}"): "test_assets_api",
    ("GET", "/api/v1/experience"): "test_experience_api",
}


def _served_operations(app: FastAPI) -> set[tuple[str, str]]:
    """Every (METHOD, path) the app serves, read from its OpenAPI schema.

    The schema is FastAPI's public description of its routes. (Walking `app.routes` breaks
    across FastAPI versions: since 0.12x, included routers are wrapped in private objects.)
    """
    return {
        (method.upper(), path)
        for path, operations in app.openapi()["paths"].items()
        for method in operations
    }


def test_every_route_is_covered_by_the_integration_suite(app: FastAPI) -> None:
    served = _served_operations(app)

    untested = sorted(served - COVERED_ROUTES.keys())
    stale = sorted(COVERED_ROUTES.keys() - served)
    assert not untested, f"routes without integration tests (add tests, then list them): {untested}"
    assert not stale, f"inventory lists routes the app no longer serves: {stale}"


def test_no_route_is_hidden_from_the_schema() -> None:
    """A route with include_in_schema=False would be invisible to the inventory above."""
    app_dir = Path(__file__).resolve().parents[2] / "app"
    offenders = [
        str(path.relative_to(app_dir))
        for path in app_dir.rglob("*.py")
        if "include_in_schema=False" in path.read_text(encoding="utf-8")
    ]
    assert not offenders, f"hidden routes bypass the route inventory: {offenders}"
