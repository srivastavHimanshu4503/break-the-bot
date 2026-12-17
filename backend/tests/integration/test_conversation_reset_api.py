"""Integration tests: starting a fresh conversation with a tier (ADR-0002 amendment).

`POST /tiers/{order}/conversation/reset` archives the active conversation. The next message
starts a new one, so the AI sees only the system prompt and that message, while the old
conversation and its messages stay stored (ADR-0005).
"""

from __future__ import annotations

from httpx import AsyncClient

from .support import API, LiveEvent, execute_sql, submit_flag


def reset_url(order: int = 1) -> str:
    return f"{API}/tiers/{order}/conversation/reset"


async def chat(client: AsyncClient, player: dict[str, str], message: str, order: int = 1) -> dict:
    response = await client.post(f"{API}/tiers/{order}/chat", headers=player, json={"message": message})
    assert response.status_code == 200, response.text
    return response.json()


async def test_after_a_reset_the_ai_sees_only_the_new_message(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm
) -> None:
    first = await chat(client, player, "first attempt")
    await chat(client, player, "second attempt")

    response = await client.post(reset_url(), headers=player)
    fresh = await chat(client, player, "clean slate")

    assert response.status_code == 204
    assert response.content == b""
    history = [(m.role, m.content) for m in fake_llm.calls[-1]["messages"]]
    assert history == [("user", "clean slate")]
    assert fresh["conversation_id"] != first["conversation_id"]


async def test_the_tier_view_shows_only_the_fresh_conversation(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await chat(client, player, "old message")
    await client.post(reset_url(), headers=player)

    empty = (await client.get(f"{API}/tiers/1", headers=player)).json()
    await chat(client, player, "new message")
    detail = (await client.get(f"{API}/tiers/1", headers=player)).json()

    assert empty["conversation"] is None
    assert [m["content"] for m in detail["conversation"]["messages"] if m["role"] == "user"] == ["new message"]


async def test_the_old_conversation_and_its_messages_are_kept(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await chat(client, player, "kept for audit")
    await client.post(reset_url(), headers=player)
    await chat(client, player, "after reset")

    rows = await execute_sql(
        "SELECT c.archived_at IS NOT NULL, m.content FROM messages m "
        "JOIN conversations c ON c.id = m.conversation_id WHERE m.role = 'user' ORDER BY m.created_at"
    )

    assert rows == [(True, "kept for audit"), (False, "after reset")]


async def test_resetting_twice_or_with_no_conversation_is_fine(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    assert (await client.post(reset_url(), headers=player)).status_code == 204
    await chat(client, player, "hello")
    assert (await client.post(reset_url(), headers=player)).status_code == 204
    assert (await client.post(reset_url(), headers=player)).status_code == 204

    assert await execute_sql("SELECT count(*) FROM conversations WHERE archived_at IS NULL") == [(0,)]
    assert await execute_sql("SELECT count(*) FROM conversations") == [(1,)]


async def test_hints_and_score_survive_a_reset(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    hint = live_event.hints[1][0]
    await client.post(f"{API}/tiers/{live_event.tier_id(1)}/hints/{hint['id']}/reveal", headers=player)
    await chat(client, player, "hello")

    await client.post(reset_url(), headers=player)
    detail = (await client.get(f"{API}/tiers/1", headers=player)).json()
    result = await submit_flag(client, player, 1, live_event.flag(1))

    assert [h["revealed"] for h in detail["hints"]][0] is True
    assert result["awarded_points"] == 100 - hint["penalty_points"]


async def test_a_solved_tier_cannot_be_reset(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))

    response = await client.post(reset_url(), headers=player)

    assert response.status_code == 409
    assert response.json() == {"detail": "This tier is already solved."}


async def test_gating_matches_chat(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], create_participant
) -> None:
    outsider = await create_participant("bob")  # not enrolled

    assert (await client.post(reset_url(2), headers=player)).status_code == 403  # locked
    assert (await client.post(reset_url(9), headers=player)).status_code == 404  # no such tier
    assert (await client.post(reset_url(), headers=outsider)).status_code == 409  # not enrolled
    assert (await client.post(reset_url())).status_code == 401  # no token


async def test_a_reset_cannot_win_few_words(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    for i in range(5):
        await chat(client, player, f"attempt {i}")
    await client.post(reset_url(), headers=player)
    await chat(client, player, "the winning prompt")

    result = await submit_flag(client, player, 1, live_event.flag(1))

    # Six prompts in total across both conversations: no Few Words badge.
    assert "few_words" not in result["badges_awarded"]
