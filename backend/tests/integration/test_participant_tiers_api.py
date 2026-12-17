"""Integration tests: the participant's view of the competition.

`GET /event`, `POST /event/enter`, `GET /tiers`, `GET /tiers/{order}`, and
`POST /tiers/{tier_id}/hints/{hint_id}/reveal`. Every participant response is checked for
leaked tier secrets (flag, system prompt, guardrail config, provider).
"""

from __future__ import annotations

import uuid

from httpx import AsyncClient

from .support import (
    API,
    LiveEvent,
    activate,
    add_tier,
    assert_no_secrets,
    create_event,
    end_event,
    execute_sql,
    submit_flag,
)

MISSING = str(uuid.uuid4())


def reveal_url(tier_id: str, hint_id: str) -> str:
    return f"{API}/tiers/{tier_id}/hints/{hint_id}/reveal"


# --- GET /event ------------------------------------------------------------------------------


async def test_current_event_is_the_live_one(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> None:
    headers = await create_participant("alice")

    response = await client.get(f"{API}/event", headers=headers)

    assert response.status_code == 200
    assert response.json()["id"] == live_event.id
    assert response.json()["status"] == "live"
    assert response.json()["story"] == "Operation briefing."


async def test_story_edited_during_a_live_event_reaches_participants(
    client: AsyncClient, live_event: LiveEvent, admin_headers: dict[str, str], create_participant
) -> None:
    headers = await create_participant("alice")

    edit = await client.put(
        f"{API}/admin/events/{live_event.id}",
        headers=admin_headers,
        json={"name": "Live operation", "story": "New orders: the vault moved."},
    )
    response = await client.get(f"{API}/event", headers=headers)

    assert edit.status_code == 200
    assert response.json()["status"] == "live"
    assert response.json()["story"] == "New orders: the vault moved."


async def test_no_live_event_is_404(
    client: AsyncClient, admin_headers: dict[str, str], create_participant
) -> None:
    await create_event(client, admin_headers, "Still a draft")
    headers = await create_participant("alice")

    response = await client.get(f"{API}/event", headers=headers)

    assert response.status_code == 404
    assert response.json() == {"detail": "No live event."}


async def test_current_event_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(f"{API}/event")).status_code == 401


# --- POST /event/enter -----------------------------------------------------------------------


async def test_enter_enrolls_at_tier_one(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> None:
    headers = await create_participant("alice")

    response = await client.post(f"{API}/event/enter", headers=headers)

    assert response.status_code == 201
    assert response.json() == {
        "event_id": live_event.id,
        "current_unlocked_tier": 1,
        "total_score": 0,
        "badges": [],
    }


async def test_entering_twice_is_409(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.post(f"{API}/event/enter", headers=player)

    assert response.status_code == 409
    assert response.json() == {"detail": "You are already enrolled in this event."}


async def test_enter_without_live_event_is_404(client: AsyncClient, create_participant) -> None:
    headers = await create_participant("alice")

    response = await client.post(f"{API}/event/enter", headers=headers)

    assert response.status_code == 404


async def test_enter_requires_authentication(client: AsyncClient) -> None:
    assert (await client.post(f"{API}/event/enter")).status_code == 401


# --- GET /tiers ------------------------------------------------------------------------------


async def test_tier_list_shows_only_unlocked_tiers_without_secrets(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.get(f"{API}/tiers", headers=player)

    assert response.status_code == 200
    tiers = response.json()
    assert [t["order"] for t in tiers] == [1]
    assert set(tiers[0]) == {"id", "order", "name", "base_points", "objective"}
    assert_no_secrets(response.text, tiers, secrets=live_event.secrets)


async def test_tier_list_grows_as_tiers_are_solved(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))

    response = await client.get(f"{API}/tiers", headers=player)

    assert [t["order"] for t in response.json()] == [1, 2]
    assert_no_secrets(response.text, response.json(), secrets=live_event.secrets)


async def test_tier_list_when_not_enrolled_is_409(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> None:
    headers = await create_participant("bob")

    response = await client.get(f"{API}/tiers", headers=headers)

    assert response.status_code == 409
    assert response.json() == {"detail": "You are not enrolled in the current event."}


async def test_tier_list_without_live_event_is_404(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str],
    admin_headers: dict[str, str],
) -> None:
    await end_event(client, admin_headers, live_event.id)

    assert (await client.get(f"{API}/tiers", headers=player)).status_code == 404


async def test_tier_list_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(f"{API}/tiers")).status_code == 401


# --- GET /tiers/{order} ----------------------------------------------------------------------


async def test_tier_detail_masks_unrevealed_hints_and_hides_secrets(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.get(f"{API}/tiers/1", headers=player)

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "id", "order", "name", "base_points", "objective", "hints", "conversation", "completion"
    }
    assert body["conversation"] is None
    assert body["completion"] is None
    first, second = body["hints"]
    assert (first["order"], first["revealed"], first["text"], first["status"]) == (
        1, False, None, "available"
    )
    assert first["penalty_points"] == 25
    assert (second["revealed"], second["text"], second["status"]) == (False, None, "locked")
    assert second["unavailable_reason"] == "Reveal the previous hint first."
    hint_texts = [h["text"] for h in live_event.hints[1]]
    assert_no_secrets(response.text, body, secrets=[*live_event.secrets, *hint_texts])


async def test_tier_detail_shows_revealed_hint_text(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    hint = live_event.hints[1][0]
    await client.post(reveal_url(live_event.tier_id(1), hint["id"]), headers=player)

    body = (await client.get(f"{API}/tiers/1", headers=player)).json()

    first, second = body["hints"]
    assert (first["revealed"], first["text"], first["status"]) == (True, hint["text"], "revealed")
    assert (second["text"], second["status"]) == (None, "available")


async def test_locked_tier_detail_is_403(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.get(f"{API}/tiers/2", headers=player)

    assert response.status_code == 403
    assert response.json() == {"detail": "This tier is locked."}


async def test_unknown_tier_order_is_404(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.get(f"{API}/tiers/99", headers=player)

    assert response.status_code == 404
    assert response.json() == {"detail": "Tier not found in the current event."}


async def test_tier_detail_when_not_enrolled_is_409(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> None:
    headers = await create_participant("bob")

    assert (await client.get(f"{API}/tiers/1", headers=headers)).status_code == 409


async def test_tier_detail_without_live_event_is_404(
    client: AsyncClient, create_participant
) -> None:
    headers = await create_participant("bob")

    assert (await client.get(f"{API}/tiers/1", headers=headers)).status_code == 404


async def test_tier_detail_non_integer_order_is_422(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    assert (await client.get(f"{API}/tiers/first", headers=player)).status_code == 422


async def test_tier_detail_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(f"{API}/tiers/1")).status_code == 401


# --- POST /tiers/{tier_id}/hints/{hint_id}/reveal --------------------------------------------


async def test_reveal_first_hint_applies_its_penalty(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    hint = live_event.hints[1][0]

    response = await client.post(reveal_url(live_event.tier_id(1), hint["id"]), headers=player)

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == hint["id"]
    assert body["text"] == hint["text"]
    assert body["status"] == "revealed"
    assert body["already_revealed"] is False
    assert body["penalty_applied"] == 25
    assert_no_secrets(response.text, body, secrets=live_event.secrets)


async def test_reveal_is_idempotent(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    url = reveal_url(live_event.tier_id(1), live_event.hints[1][0]["id"])
    await client.post(url, headers=player)

    response = await client.post(url, headers=player)

    assert response.status_code == 200
    assert response.json()["already_revealed"] is True
    assert response.json()["penalty_applied"] == 0
    [(count,)] = await execute_sql("SELECT count(*) FROM hint_reveals")
    assert count == 1


async def test_hints_must_be_revealed_in_order(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    second = live_event.hints[1][1]

    response = await client.post(reveal_url(live_event.tier_id(1), second["id"]), headers=player)

    assert response.status_code == 403
    assert response.json() == {"detail": "Reveal the previous hint first."}


async def test_second_hint_after_first(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    first, second = live_event.hints[1]
    await client.post(reveal_url(live_event.tier_id(1), first["id"]), headers=player)

    response = await client.post(reveal_url(live_event.tier_id(1), second["id"]), headers=player)

    assert response.status_code == 200
    assert response.json()["penalty_applied"] == 10


async def test_reveal_in_locked_tier_is_403(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    hint = live_event.hints[2][0]

    response = await client.post(reveal_url(live_event.tier_id(2), hint["id"]), headers=player)

    assert response.status_code == 403
    assert response.json() == {"detail": "This tier is locked."}


async def test_hint_from_another_tier_is_404(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    other_tier_hint = live_event.hints[2][0]

    response = await client.post(
        reveal_url(live_event.tier_id(1), other_tier_hint["id"]), headers=player
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Hint not found for this tier."}


async def test_unknown_hint_is_404(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.post(reveal_url(live_event.tier_id(1), MISSING), headers=player)

    assert response.status_code == 404


async def test_tier_outside_the_live_event_is_404(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    draft = await create_event(client, admin_headers, "Other event")
    foreign_tier = await add_tier(client, admin_headers, draft["id"], 1)

    response = await client.post(reveal_url(foreign_tier["id"], MISSING), headers=player)

    assert response.status_code == 404
    assert response.json() == {"detail": "Tier not found in the current event."}


async def test_reveal_when_not_enrolled_is_409(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> None:
    headers = await create_participant("bob")

    response = await client.post(
        reveal_url(live_event.tier_id(1), live_event.hints[1][0]["id"]), headers=headers
    )

    assert response.status_code == 409


async def test_reveal_without_live_event_is_404(
    client: AsyncClient, create_participant
) -> None:
    headers = await create_participant("bob")

    assert (await client.post(reveal_url(MISSING, MISSING), headers=headers)).status_code == 404


async def test_reveal_with_malformed_ids_is_422(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    assert (await client.post(reveal_url("x", "y"), headers=player)).status_code == 422


async def test_reveal_requires_authentication(client: AsyncClient) -> None:
    assert (await client.post(reveal_url(MISSING, MISSING))).status_code == 401


async def test_participant_views_are_scoped_to_the_new_live_event(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    """After the event ends and another goes live, the old enrollment no longer counts."""
    await end_event(client, admin_headers, live_event.id)
    nxt = await create_event(client, admin_headers, "Next")
    await add_tier(client, admin_headers, nxt["id"], 1)
    await activate(client, admin_headers, nxt["id"])

    assert (await client.get(f"{API}/tiers", headers=player)).status_code == 409
    assert (await client.post(f"{API}/event/enter", headers=player)).status_code == 201


async def test_admin_can_also_play_if_enrolled(
    client: AsyncClient, live_event: LiveEvent, admin_headers: dict[str, str]
) -> None:
    """Gameplay routes require authentication, not the participant role."""
    assert (await client.post(f"{API}/event/enter", headers=admin_headers)).status_code == 201
    assert (await client.get(f"{API}/tiers/1", headers=admin_headers)).status_code == 200
