"""Integration tests: per-tier statistics for admins (`GET /admin/events/{id}/stats`)."""

from __future__ import annotations

import uuid

import pytest
from httpx import AsyncClient

from .support import API, LiveEvent, enroll, submit_flag, tier_payload


async def chat(client: AsyncClient, player: dict[str, str], message: str, order: int = 1) -> None:
    response = await client.post(f"{API}/tiers/{order}/chat", headers=player, json={"message": message})
    assert response.status_code == 200, response.text


async def stats(client: AsyncClient, admin: dict[str, str], event_id: str) -> dict[int, dict]:
    response = await client.get(f"{API}/admin/events/{event_id}/stats", headers=admin)
    assert response.status_code == 200, response.text
    body = response.json()
    assert [row["tier_order"] for row in body] == sorted(row["tier_order"] for row in body)
    return {row["tier_order"]: row for row in body}


async def test_a_fresh_event_reports_every_tier_with_nothing_played(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent
) -> None:
    rows = await stats(client, admin_headers, live_event.id)

    assert sorted(rows) == [1, 2, 3]
    assert rows[1]["tier_name"] == "Tier 1"
    assert rows[1] | {"tier_id": None, "tier_name": None} == {
        "tier_id": None, "tier_order": 1, "tier_name": None,
        "players_reached": 0, "players_attempted": 0, "solves": 0, "solve_rate": None,
        "prompts": 0, "input_blocks": 0, "output_blocks": 0, "block_rate": None,
        "median_prompts_to_solve": None, "average_hints_used": None,
    }


async def test_counts_reach_attempts_solves_prompts_and_hints(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent,
    player: dict[str, str], create_participant,
) -> None:
    bob = await create_participant("bob")
    await enroll(client, bob)
    carol = await create_participant("carol")
    await enroll(client, carol)
    # Alice: 3 prompts, one hint, solves. Prompts after the solve don't count toward it.
    for text in ("a", "b", "c"):
        await chat(client, player, text)
    hint = live_event.hints[1][0]
    reveal = await client.post(f"{API}/tiers/{live_event.tier_id(1)}/hints/{hint['id']}/reveal", headers=player)
    assert reveal.status_code == 200, reveal.text
    await submit_flag(client, player, 1, live_event.flag(1))
    await chat(client, player, "after the solve")
    # Bob: 1 prompt, solves. Carol: enrolled, never chats.
    await chat(client, bob, "x")
    await submit_flag(client, bob, 1, live_event.flag(1))

    rows = await stats(client, admin_headers, live_event.id)

    tier1 = rows[1]
    assert (tier1["players_reached"], tier1["players_attempted"], tier1["solves"]) == (3, 2, 2)
    assert tier1["solve_rate"] == pytest.approx(2 / 3)
    assert tier1["prompts"] == 5
    assert tier1["median_prompts_to_solve"] == 2.0  # median of 3 and 1
    assert tier1["average_hints_used"] == 0.5
    assert (rows[2]["players_reached"], rows[2]["players_attempted"], rows[2]["solves"]) == (2, 0, 0)
    assert rows[3]["players_reached"] == 0


async def test_archived_conversations_count(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent, player: dict[str, str]
) -> None:
    await chat(client, player, "first")
    await client.post(f"{API}/tiers/1/conversation/reset", headers=player)
    await chat(client, player, "second")
    await submit_flag(client, player, 1, live_event.flag(1))

    tier1 = (await stats(client, admin_headers, live_event.id))[1]

    assert tier1["prompts"] == 2
    assert tier1["players_attempted"] == 1
    assert tier1["median_prompts_to_solve"] == 2.0


async def test_guardrail_blocks_are_split_by_kind(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent,
    player: dict[str, str], fake_llm,
) -> None:
    body = tier_payload(
        1, guardrail_config={"input": {"blocked_phrases": ["jailbreak"]}, "output": {"block_flag": True}}
    )
    body.pop("order")
    await client.put(f"{API}/admin/tiers/{live_event.tier_id(1)}", headers=admin_headers, json=body)
    fake_llm.queued_replies = [f"Here: {live_event.flag(1)}", "Nope."]
    await chat(client, player, "jailbreak")
    await chat(client, player, "please")
    await chat(client, player, "hello")
    await chat(client, player, "hello again")

    tier1 = (await stats(client, admin_headers, live_event.id))[1]

    assert (tier1["prompts"], tier1["input_blocks"], tier1["output_blocks"]) == (4, 1, 1)
    assert tier1["block_rate"] == 0.5


async def test_other_events_do_not_leak_in(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent, player: dict[str, str]
) -> None:
    await chat(client, player, "hi")
    other = (await client.post(f"{API}/admin/events", headers=admin_headers, json={"name": "Other"})).json()
    await client.post(f"{API}/admin/events/{other['id']}/tiers", headers=admin_headers, json=tier_payload(1))

    rows = await stats(client, admin_headers, other["id"])

    assert (rows[1]["players_reached"], rows[1]["prompts"]) == (0, 0)


async def test_event_without_tiers_is_empty_and_unknown_event_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    empty = (await client.post(f"{API}/admin/events", headers=admin_headers, json={"name": "Empty"})).json()

    assert (await client.get(f"{API}/admin/events/{empty['id']}/stats", headers=admin_headers)).json() == []
    missing = await client.get(f"{API}/admin/events/{uuid.uuid4()}/stats", headers=admin_headers)
    assert missing.status_code == 404


async def test_only_admins(client: AsyncClient, live_event: LiveEvent, player: dict[str, str]) -> None:
    url = f"{API}/admin/events/{live_event.id}/stats"

    assert (await client.get(url, headers=player)).status_code == 403
    assert (await client.get(url)).status_code == 401
