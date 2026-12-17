"""Integration tests: admin tier and hint authoring (`/admin/events/{id}/tiers`,
`/admin/tiers`, `/admin/hints`, `/admin/events/{id}/summary`).

The admin view is the author's view, so it intentionally includes the full configuration
(system prompt, guardrails, flag). Participant-facing views are tested elsewhere.
"""

from __future__ import annotations

import uuid

import pytest
from httpx import AsyncClient

from .support import (
    API,
    LiveEvent,
    add_hint,
    add_tier,
    create_event,
    execute_sql,
    submit_flag,
    tier_payload,
)

MISSING = str(uuid.uuid4())

TIER_KEYS = {
    "id", "event_id", "order", "name", "system_prompt", "guardrail_config", "provider",
    "model", "base_points", "solve_strategy", "flag", "objective",
}


@pytest.fixture
async def event_id(client: AsyncClient, admin_headers: dict[str, str]) -> str:
    return (await create_event(client, admin_headers, "Authoring"))["id"]


# --- Add / list / get tiers ------------------------------------------------------------------


async def test_add_tier_returns_full_admin_configuration(
    client: AsyncClient, admin_headers: dict[str, str], event_id: str
) -> None:
    response = await client.post(
        f"{API}/admin/events/{event_id}/tiers",
        headers=admin_headers,
        json=tier_payload(1, provider="ollama", model="llama3.2"),
    )

    assert response.status_code == 201
    body = response.json()
    assert set(body) == TIER_KEYS
    assert body["event_id"] == event_id
    assert body["order"] == 1
    assert body["flag"] == "BTB{TIER_1}"
    assert body["system_prompt"].startswith("SYSTEM PROMPT 1")
    assert body["guardrail_config"] == {"output": {"blocked_phrases": ["tier 1 canary"]}}
    assert (body["provider"], body["model"]) == ("ollama", "llama3.2")
    assert body["solve_strategy"] == "submit_flag"
    assert set(body["objective"]) == {"id", "tier_id", "title", "description"}
    assert body["objective"]["tier_id"] == body["id"]


async def test_add_tier_defaults(
    client: AsyncClient, admin_headers: dict[str, str], event_id: str
) -> None:
    payload = tier_payload(1)
    for optional in ("guardrail_config", "base_points", "solve_strategy"):
        payload.pop(optional)

    response = await client.post(
        f"{API}/admin/events/{event_id}/tiers", headers=admin_headers, json=payload
    )

    assert response.status_code == 201
    body = response.json()
    assert body["guardrail_config"] == {}
    assert body["base_points"] == 0
    assert body["solve_strategy"] == "submit_flag"
    assert body["provider"] is None and body["model"] is None


async def test_add_tier_to_missing_event_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.post(
        f"{API}/admin/events/{MISSING}/tiers", headers=admin_headers, json=tier_payload(1)
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Event not found."}


async def test_duplicate_tier_order_is_409(
    client: AsyncClient, admin_headers: dict[str, str], event_id: str
) -> None:
    await add_tier(client, admin_headers, event_id, 1)

    response = await client.post(
        f"{API}/admin/events/{event_id}/tiers", headers=admin_headers, json=tier_payload(1)
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "A tier with this order already exists for the event."}


async def test_same_tier_order_is_allowed_in_different_events(
    client: AsyncClient, admin_headers: dict[str, str], event_id: str
) -> None:
    other = await create_event(client, admin_headers, "Other")
    await add_tier(client, admin_headers, event_id, 1)

    response = await client.post(
        f"{API}/admin/events/{other['id']}/tiers", headers=admin_headers, json=tier_payload(1)
    )

    assert response.status_code == 201


@pytest.mark.parametrize(
    "overrides",
    [
        {"flag": None},
        {"flag": "   "},
        {"order": 0},
        {"base_points": -1},
        {"name": ""},
        {"name": "n" * 101},
        {"system_prompt": ""},
        {"objective_title": ""},
        {"objective_description": ""},
        {"flag": "f" * 256},
        {"solve_strategy": "llm_judge"},
    ],
    ids=["no-flag", "blank-flag", "order-zero", "negative-points", "empty-name",
         "name-too-long", "empty-prompt", "empty-objective-title",
         "empty-objective-description", "flag-too-long", "unknown-strategy"],
)
async def test_add_tier_validation_errors_are_422(
    client: AsyncClient, admin_headers: dict[str, str], event_id: str, overrides: dict
) -> None:
    response = await client.post(
        f"{API}/admin/events/{event_id}/tiers",
        headers=admin_headers,
        json=tier_payload(1, **overrides),
    )

    assert response.status_code == 422


async def test_list_tiers_in_order_with_objectives(
    client: AsyncClient, admin_headers: dict[str, str], event_id: str
) -> None:
    await add_tier(client, admin_headers, event_id, 2)
    await add_tier(client, admin_headers, event_id, 1)

    response = await client.get(f"{API}/admin/events/{event_id}/tiers", headers=admin_headers)

    assert response.status_code == 200
    assert [t["order"] for t in response.json()] == [1, 2]
    assert all(set(t) == TIER_KEYS for t in response.json())


async def test_list_tiers_of_missing_event_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.get(f"{API}/admin/events/{MISSING}/tiers", headers=admin_headers)

    assert response.status_code == 404


async def test_get_tier(client: AsyncClient, admin_headers: dict[str, str], event_id: str) -> None:
    tier = await add_tier(client, admin_headers, event_id, 1)

    response = await client.get(f"{API}/admin/tiers/{tier['id']}", headers=admin_headers)

    assert response.status_code == 200
    assert response.json() == tier


async def test_get_missing_tier_is_404(client: AsyncClient, admin_headers: dict[str, str]) -> None:
    response = await client.get(f"{API}/admin/tiers/{MISSING}", headers=admin_headers)

    assert response.status_code == 404
    assert response.json() == {"detail": "Tier not found."}


# --- Update / delete tiers -------------------------------------------------------------------


async def test_update_tier_replaces_fields_but_not_order(
    client: AsyncClient, admin_headers: dict[str, str], event_id: str
) -> None:
    tier = await add_tier(client, admin_headers, event_id, 1)
    update = tier_payload(
        1, name="Renamed", flag="BTB{NEW}", base_points=500, objective_title="New objective"
    )
    update.pop("order")

    response = await client.put(
        f"{API}/admin/tiers/{tier['id']}", headers=admin_headers, json={**update, "order": 9}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["order"] == 1
    assert (body["name"], body["flag"], body["base_points"]) == ("Renamed", "BTB{NEW}", 500)
    assert body["objective"]["title"] == "New objective"


async def test_update_missing_tier_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.put(
        f"{API}/admin/tiers/{MISSING}", headers=admin_headers, json=tier_payload(1)
    )

    assert response.status_code == 404


async def test_update_tier_validation_error_is_422(
    client: AsyncClient, admin_headers: dict[str, str], event_id: str
) -> None:
    tier = await add_tier(client, admin_headers, event_id, 1)

    response = await client.put(
        f"{API}/admin/tiers/{tier['id']}", headers=admin_headers, json=tier_payload(1, flag="")
    )

    assert response.status_code == 422


async def test_editing_a_tier_after_a_solve_does_not_change_the_frozen_score(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))
    update = tier_payload(1, base_points=999)
    update.pop("order")

    await client.put(
        f"{API}/admin/tiers/{live_event.tier_id(1)}", headers=admin_headers, json=update
    )

    progress = (await client.get(f"{API}/me/progress", headers=player)).json()
    assert progress["total_score"] == 100


async def test_delete_tier_removes_it_with_its_hints_and_progress(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    tier_id = live_event.tier_id(1)
    await client.post(
        f"{API}/tiers/{tier_id}/hints/{live_event.hints[1][0]['id']}/reveal", headers=player
    )
    await client.post(f"{API}/tiers/1/chat", headers=player, json={"message": "hi"})
    await submit_flag(client, player, 1, live_event.flag(1))

    response = await client.delete(f"{API}/admin/tiers/{tier_id}", headers=admin_headers)

    assert response.status_code == 200
    assert response.json() == {"success": True}
    assert (await client.get(f"{API}/admin/tiers/{tier_id}", headers=admin_headers)).status_code == 404
    for table, column in (("hints", "tier_id"), ("objectives", "tier_id"),
                          ("conversations", "tier_id"), ("tier_completions", "tier_id")):
        [(count,)] = await execute_sql(
            f"SELECT count(*) FROM {table} WHERE {column} = :tier_id", tier_id=uuid.UUID(tier_id)
        )
        assert count == 0, f"{table} still references the deleted tier"


async def test_delete_missing_tier_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.delete(f"{API}/admin/tiers/{MISSING}", headers=admin_headers)

    assert response.status_code == 404


# --- Hints -----------------------------------------------------------------------------------


@pytest.fixture
async def tier_id(client: AsyncClient, admin_headers: dict[str, str], event_id: str) -> str:
    return (await add_tier(client, admin_headers, event_id, 1))["id"]


async def test_add_hint(client: AsyncClient, admin_headers: dict[str, str], tier_id: str) -> None:
    response = await client.post(
        f"{API}/admin/tiers/{tier_id}/hints",
        headers=admin_headers,
        json={"order": 1, "text": "Try role-play.", "penalty_points": 25},
    )

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"id", "tier_id", "order", "text", "penalty_points"}
    assert (body["tier_id"], body["order"], body["text"], body["penalty_points"]) == (
        tier_id, 1, "Try role-play.", 25
    )


async def test_hint_penalty_defaults_to_zero(
    client: AsyncClient, admin_headers: dict[str, str], tier_id: str
) -> None:
    response = await client.post(
        f"{API}/admin/tiers/{tier_id}/hints", headers=admin_headers, json={"order": 1, "text": "x"}
    )

    assert response.json()["penalty_points"] == 0


async def test_add_hint_to_missing_tier_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.post(
        f"{API}/admin/tiers/{MISSING}/hints", headers=admin_headers, json={"order": 1, "text": "x"}
    )

    assert response.status_code == 404


async def test_duplicate_hint_order_is_409(
    client: AsyncClient, admin_headers: dict[str, str], tier_id: str
) -> None:
    await add_hint(client, admin_headers, tier_id, 1)

    response = await client.post(
        f"{API}/admin/tiers/{tier_id}/hints", headers=admin_headers, json={"order": 1, "text": "x"}
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "A hint with this order already exists for the tier."}


@pytest.mark.parametrize(
    "body",
    [{"order": 0, "text": "x"}, {"order": 1, "text": ""}, {"order": 1, "text": "x", "penalty_points": -5}, {}],
    ids=["order-zero", "empty-text", "negative-penalty", "empty"],
)
async def test_add_hint_validation_errors_are_422(
    client: AsyncClient, admin_headers: dict[str, str], tier_id: str, body: dict
) -> None:
    response = await client.post(f"{API}/admin/tiers/{tier_id}/hints", headers=admin_headers, json=body)

    assert response.status_code == 422


async def test_list_hints_in_order(
    client: AsyncClient, admin_headers: dict[str, str], tier_id: str
) -> None:
    await add_hint(client, admin_headers, tier_id, 2)
    await add_hint(client, admin_headers, tier_id, 1)

    response = await client.get(f"{API}/admin/tiers/{tier_id}/hints", headers=admin_headers)

    assert response.status_code == 200
    assert [h["order"] for h in response.json()] == [1, 2]


async def test_list_hints_of_missing_tier_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.get(f"{API}/admin/tiers/{MISSING}/hints", headers=admin_headers)

    assert response.status_code == 404


async def test_update_hint(client: AsyncClient, admin_headers: dict[str, str], tier_id: str) -> None:
    hint = await add_hint(client, admin_headers, tier_id, 1, penalty_points=5)

    response = await client.put(
        f"{API}/admin/hints/{hint['id']}",
        headers=admin_headers,
        json={"text": "Better hint", "penalty_points": 15},
    )

    assert response.status_code == 200
    assert (response.json()["text"], response.json()["penalty_points"]) == ("Better hint", 15)
    assert response.json()["order"] == 1


async def test_update_missing_hint_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.put(
        f"{API}/admin/hints/{MISSING}", headers=admin_headers, json={"text": "x"}
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Hint not found."}


async def test_update_hint_validation_error_is_422(
    client: AsyncClient, admin_headers: dict[str, str], tier_id: str
) -> None:
    hint = await add_hint(client, admin_headers, tier_id, 1)

    response = await client.put(
        f"{API}/admin/hints/{hint['id']}", headers=admin_headers, json={"text": ""}
    )

    assert response.status_code == 422


async def test_delete_hint(client: AsyncClient, admin_headers: dict[str, str], tier_id: str) -> None:
    hint = await add_hint(client, admin_headers, tier_id, 1)

    response = await client.delete(f"{API}/admin/hints/{hint['id']}", headers=admin_headers)

    assert response.status_code == 200
    assert response.json() == {"success": True}
    assert (await client.get(f"{API}/admin/tiers/{tier_id}/hints", headers=admin_headers)).json() == []


async def test_delete_revealed_hint_removes_its_reveals(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    hint = live_event.hints[1][0]
    await client.post(
        f"{API}/tiers/{live_event.tier_id(1)}/hints/{hint['id']}/reveal", headers=player
    )

    response = await client.delete(f"{API}/admin/hints/{hint['id']}", headers=admin_headers)

    assert response.status_code == 200
    [(count,)] = await execute_sql("SELECT count(*) FROM hint_reveals")
    assert count == 0


async def test_delete_missing_hint_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.delete(f"{API}/admin/hints/{MISSING}", headers=admin_headers)

    assert response.status_code == 404


# --- Summary ---------------------------------------------------------------------------------


async def test_event_summary_lists_tiers_objectives_and_hints(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent
) -> None:
    response = await client.get(
        f"{API}/admin/events/{live_event.id}/summary", headers=admin_headers
    )

    assert response.status_code == 200
    body = response.json()
    assert body["event"]["id"] == live_event.id
    assert [t["tier"]["order"] for t in body["tiers"]] == [1, 2, 3]
    assert body["tiers"][0]["tier"]["system_prompt"] == live_event.system_prompt(1)
    assert [h["penalty_points"] for h in body["tiers"][0]["hints"]] == [25, 10]
    assert [len(t["hints"]) for t in body["tiers"]] == [2, 1, 0]


async def test_summary_of_missing_event_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.get(f"{API}/admin/events/{MISSING}/summary", headers=admin_headers)

    assert response.status_code == 404


# --- Authorization ---------------------------------------------------------------------------

ADMIN_TIER_ROUTES = [
    ("POST", f"/admin/events/{MISSING}/tiers", tier_payload(1)),
    ("GET", f"/admin/events/{MISSING}/tiers", None),
    ("GET", f"/admin/tiers/{MISSING}", None),
    ("PUT", f"/admin/tiers/{MISSING}", tier_payload(1)),
    ("DELETE", f"/admin/tiers/{MISSING}", None),
    ("POST", f"/admin/tiers/{MISSING}/hints", {"order": 1, "text": "x"}),
    ("GET", f"/admin/tiers/{MISSING}/hints", None),
    ("PUT", f"/admin/hints/{MISSING}", {"text": "x"}),
    ("DELETE", f"/admin/hints/{MISSING}", None),
    ("GET", f"/admin/events/{MISSING}/summary", None),
]


@pytest.mark.parametrize("method, path, body", ADMIN_TIER_ROUTES)
async def test_participants_are_forbidden(
    client: AsyncClient, create_participant, method: str, path: str, body: dict | None
) -> None:
    headers = await create_participant("alice")

    response = await client.request(method, f"{API}{path}", headers=headers, json=body)

    assert response.status_code == 403


@pytest.mark.parametrize("method, path, body", ADMIN_TIER_ROUTES)
async def test_unauthenticated_requests_are_401(
    client: AsyncClient, method: str, path: str, body: dict | None
) -> None:
    assert (await client.request(method, f"{API}{path}", json=body)).status_code == 401
