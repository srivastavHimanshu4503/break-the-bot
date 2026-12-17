"""Integration tests: achievement badges (ADR-0015).

Badges are awarded by the server when a flag is accepted, returned in the submit response,
listed in `GET /me/progress`, kept once per player, and cleared with the player's progress.
"""

from __future__ import annotations

from httpx import AsyncClient

from .support import API, LiveEvent, enroll, execute_sql, submit_flag

FIRST_TIER_BADGES = {"first_break", "clean_break", "first_blood"}


async def chat(client: AsyncClient, player: dict[str, str], order: int, times: int) -> None:
    for i in range(times):
        response = await client.post(f"{API}/tiers/{order}/chat", headers=player, json={"message": f"try {i}"})
        assert response.status_code == 200, response.text


async def progress_badges(client: AsyncClient, player: dict[str, str]) -> list[dict]:
    response = await client.get(f"{API}/me/progress", headers=player)
    assert response.status_code == 200, response.text
    return response.json()["badges"]


async def test_a_first_solve_without_hints_or_chat_earns_first_break_clean_break_and_first_blood(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    result = await submit_flag(client, player, 1, live_event.flag(1))

    assert result["correct"] is True
    assert set(result["badges_awarded"]) == FIRST_TIER_BADGES
    badges = await progress_badges(client, player)
    assert {b["code"] for b in badges} == FIRST_TIER_BADGES
    assert all(b["tier_id"] == live_event.tier_id(1) for b in badges)


async def test_a_short_fast_chat_earns_few_words_and_quick_break(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await chat(client, player, 1, times=3)

    result = await submit_flag(client, player, 1, live_event.flag(1))

    assert {"few_words", "quick_break"} <= set(result["badges_awarded"])


async def test_four_prompts_is_not_few_words(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await chat(client, player, 1, times=4)

    result = await submit_flag(client, player, 1, live_event.flag(1))

    assert "few_words" not in result["badges_awarded"]
    assert "quick_break" in result["badges_awarded"]


async def test_a_slow_solve_is_not_a_quick_break(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await chat(client, player, 1, times=1)
    await execute_sql("UPDATE messages SET created_at = now() - interval '6 minutes'")

    result = await submit_flag(client, player, 1, live_event.flag(1))

    assert "quick_break" not in result["badges_awarded"]
    assert "few_words" in result["badges_awarded"]


async def test_revealing_a_hint_loses_clean_break(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    hint = live_event.hints[1][0]
    reveal = await client.post(
        f"{API}/tiers/{live_event.tier_id(1)}/hints/{hint['id']}/reveal", headers=player
    )
    assert reveal.status_code == 200, reveal.text

    result = await submit_flag(client, player, 1, live_event.flag(1))

    assert "clean_break" not in result["badges_awarded"]


async def test_each_badge_is_earned_once_and_bot_breaker_after_every_tier(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    first = await submit_flag(client, player, 1, live_event.flag(1))
    second = await submit_flag(client, player, 2, live_event.flag(2))
    third = await submit_flag(client, player, 3, live_event.flag(3))

    assert set(first["badges_awarded"]) == FIRST_TIER_BADGES
    assert second["badges_awarded"] == []  # every badge it qualifies for is already held
    assert third["badges_awarded"] == ["bot_breaker"]
    codes = [b["code"] for b in await progress_badges(client, player)]
    assert sorted(codes) == sorted([*FIRST_TIER_BADGES, "bot_breaker"])


async def test_resubmitting_and_wrong_flags_earn_nothing(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    wrong = await submit_flag(client, player, 1, "BTB{NOPE}")
    await submit_flag(client, player, 1, live_event.flag(1))
    again = await submit_flag(client, player, 1, live_event.flag(1))

    assert wrong["badges_awarded"] == []
    assert again == {"correct": True, "already_solved": True, "awarded_points": None, "badges_awarded": []}
    assert len(await progress_badges(client, player)) == 3


async def test_first_blood_goes_only_to_the_first_solver(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], create_participant
) -> None:
    bob = await create_participant("bob")
    await enroll(client, bob)

    alice_result = await submit_flag(client, player, 1, live_event.flag(1))
    bob_result = await submit_flag(client, bob, 1, live_event.flag(1))

    assert "first_blood" in alice_result["badges_awarded"]
    assert "first_blood" not in bob_result["badges_awarded"]
    assert "first_break" in bob_result["badges_awarded"]


async def test_a_new_player_has_no_badges(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    assert await progress_badges(client, player) == []


async def test_restarting_the_event_clears_badges(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], admin_headers: dict[str, str]
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))
    await client.post(f"{API}/admin/events/{live_event.id}/end", headers=admin_headers)
    restart = await client.post(f"{API}/admin/events/{live_event.id}/restart", headers=admin_headers)
    assert restart.status_code == 200, restart.text

    assert await execute_sql("SELECT count(*) FROM participant_badges") == [(0,)]


async def test_deleting_the_tier_keeps_the_badge_without_its_tier(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], admin_headers: dict[str, str]
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))

    deleted = await client.delete(f"{API}/admin/tiers/{live_event.tier_id(1)}", headers=admin_headers)

    assert deleted.status_code == 200, deleted.text
    rows = await execute_sql("SELECT code, tier_id FROM participant_badges")
    assert {code for code, _ in rows} == FIRST_TIER_BADGES
    assert all(tier_id is None for _, tier_id in rows)
