"""Integration tests: admin event lifecycle (`/admin/events`).

Covers the single-live-event invariant, restart semantics, and cascading delete.
"""

from __future__ import annotations

import uuid

import pytest
from httpx import AsyncClient

from .support import (
    API,
    LiveEvent,
    activate,
    add_tier,
    create_event,
    end_event,
    enroll,
    execute_sql,
    submit_flag,
)

EVENTS = f"{API}/admin/events"
MISSING = str(uuid.uuid4())


# --- Create / list / update ------------------------------------------------------------------


async def test_create_event_starts_as_draft(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.post(
        EVENTS,
        headers=admin_headers,
        json={
            "name": "CTF Day",
            "starts_at": "2026-01-01T09:00:00Z",
            "ends_at": "2026-01-01T17:00:00Z",
            "story": "The mission begins.",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"id", "name", "status", "starts_at", "ends_at", "story", "experience"}
    assert body["name"] == "CTF Day"
    assert body["status"] == "draft"
    assert body["story"] == "The mission begins."
    assert body["starts_at"].startswith("2026-01-01T09:00:00")


async def test_create_event_with_only_a_name(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    body = await create_event(client, admin_headers, "Minimal")

    assert body["starts_at"] is None
    assert body["ends_at"] is None
    assert body["story"] is None


@pytest.mark.parametrize(
    "body",
    [{}, {"name": ""}, {"name": "x" * 201}, {"name": "ok", "starts_at": "not-a-date"}],
    ids=["missing-name", "empty-name", "name-too-long", "bad-date"],
)
async def test_create_event_validation_errors_are_422(
    client: AsyncClient, admin_headers: dict[str, str], body: dict
) -> None:
    assert (await client.post(EVENTS, headers=admin_headers, json=body)).status_code == 422


async def test_list_events(client: AsyncClient, admin_headers: dict[str, str]) -> None:
    first = await create_event(client, admin_headers, "First")
    second = await create_event(client, admin_headers, "Second")

    response = await client.get(EVENTS, headers=admin_headers)

    assert response.status_code == 200
    assert {e["id"] for e in response.json()} == {first["id"], second["id"]}


async def test_update_event_edits_fields_but_not_status(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    event = await create_event(client, admin_headers, "Old name")

    response = await client.put(
        f"{EVENTS}/{event['id']}",
        headers=admin_headers,
        json={"name": "New name", "story": "New story", "status": "live"},
    )

    assert response.status_code == 200
    assert response.json()["name"] == "New name"
    assert response.json()["story"] == "New story"
    assert response.json()["status"] == "draft"


async def test_update_missing_event_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.put(f"{EVENTS}/{MISSING}", headers=admin_headers, json={"name": "x"})

    assert response.status_code == 404
    assert response.json() == {"detail": "Event not found."}


async def test_update_event_validation_error_is_422(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    event = await create_event(client, admin_headers)

    response = await client.put(f"{EVENTS}/{event['id']}", headers=admin_headers, json={"name": ""})

    assert response.status_code == 422


async def test_malformed_event_id_is_422(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.post(f"{EVENTS}/not-a-uuid/activate", headers=admin_headers)

    assert response.status_code == 422


# --- Activate / end: single live event --------------------------------------------------------


async def test_activate_sets_event_live(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    event = await create_event(client, admin_headers)

    response = await client.post(f"{EVENTS}/{event['id']}/activate", headers=admin_headers)

    assert response.status_code == 200
    assert response.json()["status"] == "live"


async def test_activating_the_already_live_event_again_is_allowed(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    event = await create_event(client, admin_headers)
    await activate(client, admin_headers, event["id"])

    response = await client.post(f"{EVENTS}/{event['id']}/activate", headers=admin_headers)

    assert response.status_code == 200


async def test_only_one_event_can_be_live(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    first = await create_event(client, admin_headers, "First")
    second = await create_event(client, admin_headers, "Second")
    await activate(client, admin_headers, first["id"])

    response = await client.post(f"{EVENTS}/{second['id']}/activate", headers=admin_headers)

    assert response.status_code == 409
    assert response.json() == {"detail": "Another event is already live."}
    [(live_count,)] = await execute_sql("SELECT count(*) FROM events WHERE status = 'live'")
    assert live_count == 1


async def test_end_event_then_another_can_go_live(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    first = await create_event(client, admin_headers, "First")
    second = await create_event(client, admin_headers, "Second")
    await activate(client, admin_headers, first["id"])

    ended = await client.post(f"{EVENTS}/{first['id']}/end", headers=admin_headers)
    activated = await client.post(f"{EVENTS}/{second['id']}/activate", headers=admin_headers)

    assert ended.status_code == 200
    assert ended.json()["status"] == "ended"
    assert activated.status_code == 200


@pytest.mark.parametrize("action", ["activate", "end", "restart"])
async def test_status_actions_on_missing_event_are_404(
    client: AsyncClient, admin_headers: dict[str, str], action: str
) -> None:
    response = await client.post(f"{EVENTS}/{MISSING}/{action}", headers=admin_headers)

    assert response.status_code == 404
    assert response.json() == {"detail": "Event not found."}


# --- Restart ---------------------------------------------------------------------------------


async def test_restarting_a_draft_event_is_409(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    event = await create_event(client, admin_headers)

    response = await client.post(f"{EVENTS}/{event['id']}/restart", headers=admin_headers)

    assert response.status_code == 409
    assert response.json() == {"detail": "A draft event cannot be restarted; activate it instead."}


async def test_restart_clears_gameplay_but_keeps_configuration(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    hint = live_event.hints[1][0]
    await client.post(
        f"{API}/tiers/{live_event.tier_id(1)}/hints/{hint['id']}/reveal", headers=player
    )
    await client.post(f"{API}/tiers/1/chat", headers=player, json={"message": "hi"})
    await submit_flag(client, player, 1, live_event.flag(1))
    await end_event(client, admin_headers, live_event.id)

    response = await client.post(f"{EVENTS}/{live_event.id}/restart", headers=admin_headers)

    assert response.status_code == 200
    assert response.json()["status"] == "live"
    for table in ("participations", "tier_completions", "hint_reveals", "conversations", "messages"):
        [(count,)] = await execute_sql(f"SELECT count(*) FROM {table}")
        assert count == 0, f"{table} not cleared"
    [(tier_count,)] = await execute_sql("SELECT count(*) FROM tiers")
    [(hint_count,)] = await execute_sql("SELECT count(*) FROM hints")
    assert (tier_count, hint_count) == (3, 3)
    # Users and credentials survive; the participant must re-enroll.
    assert (await client.get(f"{API}/me/progress", headers=player)).status_code == 409
    await enroll(client, player)


async def test_restart_is_409_when_another_event_is_live(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    first = await create_event(client, admin_headers, "First")
    second = await create_event(client, admin_headers, "Second")
    await activate(client, admin_headers, first["id"])
    await end_event(client, admin_headers, first["id"])
    await activate(client, admin_headers, second["id"])

    response = await client.post(f"{EVENTS}/{first['id']}/restart", headers=admin_headers)

    assert response.status_code == 409
    assert response.json() == {"detail": "Another event is already live."}


# --- Delete ----------------------------------------------------------------------------------


async def test_delete_event_removes_it_and_all_its_data(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    await client.post(f"{API}/tiers/1/chat", headers=player, json={"message": "hi"})
    await submit_flag(client, player, 1, live_event.flag(1))
    await end_event(client, admin_headers, live_event.id)

    response = await client.delete(f"{EVENTS}/{live_event.id}", headers=admin_headers)

    assert response.status_code == 200
    assert response.json() == {"success": True}
    assert (await client.get(EVENTS, headers=admin_headers)).json() == []
    for table in ("tiers", "objectives", "hints", "participations", "tier_completions",
                  "conversations", "messages"):
        [(count,)] = await execute_sql(f"SELECT count(*) FROM {table}")
        assert count == 0, f"{table} not cleared"
    [(user_count,)] = await execute_sql("SELECT count(*) FROM users")
    assert user_count == 2  # admin + alice are untouched


async def test_delete_missing_event_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.delete(f"{EVENTS}/{MISSING}", headers=admin_headers)

    assert response.status_code == 404


async def test_deleting_a_live_event_is_409_and_keeps_all_data(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))

    response = await client.delete(f"{EVENTS}/{live_event.id}", headers=admin_headers)

    assert response.status_code == 409
    assert response.json() == {"detail": "A live event cannot be deleted; end it first."}
    assert (await client.get(f"{API}/me/progress", headers=player)).json()["total_score"] == 100
    for table, expected in (("events", 1), ("tiers", 3), ("participations", 1), ("tier_completions", 1)):
        [(count,)] = await execute_sql(f"SELECT count(*) FROM {table}")
        assert count == expected, f"{table} changed"


async def test_delete_draft_event_with_tiers(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    event = await create_event(client, admin_headers)
    await add_tier(client, admin_headers, event["id"], 1)

    response = await client.delete(f"{EVENTS}/{event['id']}", headers=admin_headers)

    assert response.status_code == 200


# --- Authorization ---------------------------------------------------------------------------

ADMIN_EVENT_ROUTES = [
    ("POST", "/admin/events", {"name": "x"}),
    ("GET", "/admin/events", None),
    ("PUT", f"/admin/events/{MISSING}", {"name": "x"}),
    ("POST", f"/admin/events/{MISSING}/activate", None),
    ("POST", f"/admin/events/{MISSING}/end", None),
    ("POST", f"/admin/events/{MISSING}/restart", None),
    ("DELETE", f"/admin/events/{MISSING}", None),
]


@pytest.mark.parametrize("method, path, body", ADMIN_EVENT_ROUTES)
async def test_participants_are_forbidden(
    client: AsyncClient, create_participant, method: str, path: str, body: dict | None
) -> None:
    headers = await create_participant("alice")

    response = await client.request(method, f"{API}{path}", headers=headers, json=body)

    assert response.status_code == 403


@pytest.mark.parametrize("method, path, body", ADMIN_EVENT_ROUTES)
async def test_unauthenticated_requests_are_401(
    client: AsyncClient, method: str, path: str, body: dict | None
) -> None:
    assert (await client.request(method, f"{API}{path}", json=body)).status_code == 401
