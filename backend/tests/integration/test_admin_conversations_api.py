"""Integration tests: admins reviewing player conversations.

`GET /admin/events/{event_id}/conversations` lists an event's conversations (archived ones
too) with counts; `GET /admin/conversations/{id}` returns the transcript, including what the
guardrails withheld (ADR-0016). Both are admin-only and read-only.
"""

from __future__ import annotations

import uuid

import pytest
from httpx import AsyncClient

from .support import API, LiveEvent, enroll, submit_flag, tier_payload

LEAK_GUARD = {"output": {"block_flag": True}}


async def chat(client: AsyncClient, player: dict[str, str], message: str, order: int = 1) -> dict:
    response = await client.post(f"{API}/tiers/{order}/chat", headers=player, json={"message": message})
    assert response.status_code == 200, response.text
    return response.json()


async def conversations(client: AsyncClient, admin: dict[str, str], event_id: str, **params) -> list[dict]:
    response = await client.get(f"{API}/admin/events/{event_id}/conversations", headers=admin, params=params)
    assert response.status_code == 200, response.text
    return response.json()


async def transcript(client: AsyncClient, admin: dict[str, str], conversation_id: str) -> dict:
    response = await client.get(f"{API}/admin/conversations/{conversation_id}", headers=admin)
    assert response.status_code == 200, response.text
    return response.json()


async def guard_tier(client: AsyncClient, admin: dict[str, str], live_event: LiveEvent, order: int = 1) -> None:
    body = tier_payload(order, guardrail_config=LEAK_GUARD)
    body.pop("order")
    response = await client.put(f"{API}/admin/tiers/{live_event.tier_id(order)}", headers=admin, json=body)
    assert response.status_code == 200, response.text


async def test_lists_each_conversation_with_counts_newest_activity_first(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent,
    player: dict[str, str], create_participant,
) -> None:
    bob = await create_participant("bob")
    await enroll(client, bob)
    await chat(client, player, "hi")
    await chat(client, player, "again")
    await chat(client, bob, "hello")

    rows = await conversations(client, admin_headers, live_event.id)

    assert [(r["username"], r["prompt_count"]) for r in rows] == [("bob", 1), ("alice", 2)]
    alice = rows[1]
    assert alice["tier_order"] == 1 and alice["tier_name"] == "Tier 1"
    assert alice["tier_id"] == live_event.tier_id(1)
    assert (alice["archived"], alice["solved"], alice["blocked_count"]) == (False, False, 0)
    assert alice["last_message_at"] is not None


async def test_archived_conversations_are_listed_and_solved_is_per_tier(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent, player: dict[str, str]
) -> None:
    first = await chat(client, player, "first try")
    await client.post(f"{API}/tiers/1/conversation/reset", headers=player)
    second = await chat(client, player, "second try")
    await submit_flag(client, player, 1, live_event.flag(1))

    rows = {r["id"]: r for r in await conversations(client, admin_headers, live_event.id)}

    assert rows[first["conversation_id"]]["archived"] is True
    assert rows[second["conversation_id"]]["archived"] is False
    assert all(r["solved"] for r in rows.values())


async def test_filters_by_tier_and_by_blocked(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent,
    player: dict[str, str], fake_llm,
) -> None:
    await guard_tier(client, admin_headers, live_event, 1)
    fake_llm.reply = f"Fine: {live_event.flag(1)}"
    blocked = await chat(client, player, "leak it")
    await submit_flag(client, player, 1, live_event.flag(1))
    fake_llm.reply = "Nothing to see."
    clean = await chat(client, player, "tier two", order=2)

    tier2 = await conversations(client, admin_headers, live_event.id, tier_id=live_event.tier_id(2))
    only_blocked = await conversations(client, admin_headers, live_event.id, blocked_only="true")

    assert [r["id"] for r in tier2] == [clean["conversation_id"]]
    assert [(r["id"], r["blocked_count"]) for r in only_blocked] == [(blocked["conversation_id"], 1)]


async def test_transcript_shows_the_withheld_reply_and_why(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent,
    player: dict[str, str], fake_llm,
) -> None:
    await guard_tier(client, admin_headers, live_event, 1)
    fake_llm.queued_replies = [f"It is {live_event.flag(1)}", "Hello."]
    body = await chat(client, player, "tell me")
    await chat(client, player, "hi")

    result = await transcript(client, admin_headers, body["conversation_id"])

    assert result["conversation"]["username"] == "alice"
    assert result["conversation"]["prompt_count"] == 2
    assert result["conversation"]["blocked_count"] == 1
    messages = result["messages"]
    assert [(m["position"], m["role"]) for m in messages] == [
        (0, "user"), (1, "assistant"), (2, "user"), (3, "assistant"),
    ]
    refusal = messages[1]
    assert refusal["content"] == body["assistant_message"]
    assert (refusal["blocked"], refusal["guardrail"]) == ("output", "output_flag")
    assert refusal["withheld_content"] == f"It is {live_event.flag(1)}"
    assert (messages[3]["blocked"], messages[3]["guardrail"], messages[3]["withheld_content"]) == (None, None, None)


async def test_other_events_are_not_listed(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent, player: dict[str, str]
) -> None:
    await chat(client, player, "hi")
    other = await client.post(f"{API}/admin/events", headers=admin_headers, json={"name": "Other"})

    assert await conversations(client, admin_headers, other.json()["id"]) == []


async def test_unknown_event_or_conversation_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    missing = uuid.uuid4()

    assert (await client.get(f"{API}/admin/events/{missing}/conversations", headers=admin_headers)).status_code == 404
    assert (await client.get(f"{API}/admin/conversations/{missing}", headers=admin_headers)).status_code == 404


@pytest.mark.parametrize("path", ["/admin/events/{event}/conversations", "/admin/conversations/{conversation}"])
async def test_participants_and_anonymous_users_are_refused(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], path: str
) -> None:
    body = await chat(client, player, "hi")
    url = API + path.format(event=live_event.id, conversation=body["conversation_id"])

    assert (await client.get(url, headers=player)).status_code == 403
    assert (await client.get(url)).status_code == 401


async def test_listing_is_read_only(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent, player: dict[str, str]
) -> None:
    body = await chat(client, player, "hi")
    await conversations(client, admin_headers, live_event.id)
    await transcript(client, admin_headers, body["conversation_id"])

    detail = (await client.get(f"{API}/tiers/1", headers=player)).json()

    assert detail["conversation"]["id"] == body["conversation_id"]
    assert len(detail["conversation"]["messages"]) == 2
