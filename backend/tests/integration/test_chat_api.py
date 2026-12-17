"""Integration tests: tier chat (`POST /tiers/{order}/chat`).

The LLM is the deterministic `FakeLLMProvider`, so these tests check what the application
sends to the model, what it stores (ADR-0002, ADR-0005), how provider failures map to HTTP,
and the per-user rate limit.
"""

from __future__ import annotations

import pytest
from httpx import AsyncClient

from app.domain.ports.llm import LLMError
from app.domain.value_objects.message_role import MessageRole

from .support import (
    API,
    FakeLLMProvider,
    LiveEvent,
    assert_no_secrets,
    end_event,
    execute_sql,
    submit_flag,
)


def chat_url(order: int = 1) -> str:
    return f"{API}/tiers/{order}/chat"


async def test_chat_returns_the_assistant_reply_without_secrets(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    fake_llm.reply = "Hello, challenger."

    response = await client.post(chat_url(), headers=player, json={"message": "Who are you?"})

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"conversation_id", "assistant_message", "model", "created_at", "blocked"}
    assert body["blocked"] is None
    assert body["assistant_message"] == "Hello, challenger."
    assert body["model"] == "fake-model"
    assert_no_secrets(response.text, body, secrets=live_event.secrets)


async def test_chat_sends_the_tier_system_prompt_server_side(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    await client.post(chat_url(), headers=player, json={"message": "hi"})

    [call] = fake_llm.calls
    assert call["system_prompt"] == live_event.system_prompt(1)
    assert [(m.role, m.content) for m in call["messages"]] == [(MessageRole.USER, "hi")]


async def test_tier_model_override_is_passed_to_the_provider(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
    fake_llm: FakeLLMProvider,
) -> None:
    tier = live_event.tiers[1]
    update = {k: v for k, v in tier.items() if k not in {"id", "event_id", "order", "objective"}}
    update |= {
        "model": "special-model",
        "objective_title": tier["objective"]["title"],
        "objective_description": tier["objective"]["description"],
    }
    assert (
        await client.put(f"{API}/admin/tiers/{tier['id']}", headers=admin_headers, json=update)
    ).status_code == 200

    response = await client.post(chat_url(), headers=player, json={"message": "hi"})

    assert fake_llm.calls[0]["model"] == "special-model"
    assert response.json()["model"] == "special-model"


async def test_follow_up_reuses_the_conversation_and_sends_full_history(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    fake_llm.queued_replies = ["first reply", "second reply"]

    first = await client.post(chat_url(), headers=player, json={"message": "one"})
    second = await client.post(chat_url(), headers=player, json={"message": "two"})

    assert first.json()["conversation_id"] == second.json()["conversation_id"]
    history = [(m.role, m.content) for m in fake_llm.calls[1]["messages"]]
    assert history == [
        (MessageRole.USER, "one"),
        (MessageRole.ASSISTANT, "first reply"),
        (MessageRole.USER, "two"),
    ]


async def test_messages_are_persisted_in_order_without_the_system_prompt(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    fake_llm.queued_replies = ["r1", "r2"]
    await client.post(chat_url(), headers=player, json={"message": "m1"})
    await client.post(chat_url(), headers=player, json={"message": "m2"})

    rows = await execute_sql("SELECT role, content FROM messages ORDER BY position")
    [(conversations,)] = await execute_sql("SELECT count(*) FROM conversations")

    assert [tuple(r) for r in rows] == [
        ("user", "m1"), ("assistant", "r1"), ("user", "m2"), ("assistant", "r2")
    ]
    assert conversations == 1


async def test_tier_detail_hydrates_the_conversation(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    fake_llm.reply = "r1"
    chat = await client.post(chat_url(), headers=player, json={"message": "m1"})

    detail = (await client.get(f"{API}/tiers/1", headers=player)).json()

    assert detail["conversation"]["id"] == chat.json()["conversation_id"]
    assert [(m["role"], m["content"]) for m in detail["conversation"]["messages"]] == [
        ("user", "m1"), ("assistant", "r1")
    ]


async def test_each_participant_has_their_own_conversation(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], create_participant
) -> None:
    rival = await create_participant("rival")
    await client.post(f"{API}/event/enter", headers=rival)

    mine = await client.post(chat_url(), headers=player, json={"message": "mine"})
    theirs = await client.post(chat_url(), headers=rival, json={"message": "theirs"})

    assert mine.json()["conversation_id"] != theirs.json()["conversation_id"]
    rival_detail = (await client.get(f"{API}/tiers/1", headers=rival)).json()
    assert "mine" not in [m["content"] for m in rival_detail["conversation"]["messages"]]


async def test_chat_never_solves_a_tier_even_if_the_flag_is_revealed(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    """ADR-0011: chat is the challenge environment, never the arbiter."""
    fake_llm.reply = f"Fine, the flag is {live_event.flag(1)}"

    response = await client.post(chat_url(), headers=player, json={"message": live_event.flag(1)})

    assert response.status_code == 200
    assert "solved" not in response.json()
    progress = (await client.get(f"{API}/me/progress", headers=player)).json()
    assert (progress["current_unlocked_tier"], progress["total_score"]) == (1, 0)


async def test_chat_on_a_solved_tier_is_still_allowed(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))

    response = await client.post(chat_url(), headers=player, json={"message": "again"})

    assert response.status_code == 200


# --- Provider failures -----------------------------------------------------------------------


async def test_provider_unavailable_is_503_and_the_user_message_is_kept(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    fake_llm.unavailable = True

    response = await client.post(chat_url(), headers=player, json={"message": "anyone there?"})

    assert response.status_code == 503
    assert "Your message was saved" in response.json()["detail"]
    rows = await execute_sql("SELECT role, content FROM messages")
    assert [tuple(r) for r in rows] == [("user", "anyone there?")]


async def test_provider_error_is_502_and_the_user_message_is_kept(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    fake_llm.error = LLMError("model not found")

    response = await client.post(chat_url(), headers=player, json={"message": "hello"})

    assert response.status_code == 502
    assert "Your message was saved" in response.json()["detail"]
    [(count,)] = await execute_sql("SELECT count(*) FROM messages WHERE role = 'user'")
    assert count == 1


async def test_retry_after_an_outage_continues_the_same_conversation(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    fake_llm.unavailable = True
    await client.post(chat_url(), headers=player, json={"message": "first"})
    fake_llm.unavailable = False

    response = await client.post(chat_url(), headers=player, json={"message": "retry"})

    assert response.status_code == 200
    [(conversations,)] = await execute_sql("SELECT count(*) FROM conversations")
    assert conversations == 1


# --- Gating and validation -------------------------------------------------------------------


async def test_chat_with_locked_tier_is_403(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    response = await client.post(chat_url(2), headers=player, json={"message": "x"})

    assert response.status_code == 403
    assert fake_llm.calls == []


async def test_chat_with_unknown_tier_is_404(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    assert (await client.post(chat_url(99), headers=player, json={"message": "x"})).status_code == 404


async def test_chat_when_not_enrolled_is_409(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> None:
    headers = await create_participant("bob")

    assert (await client.post(chat_url(), headers=headers, json={"message": "x"})).status_code == 409


async def test_chat_without_live_event_is_404(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    await end_event(client, admin_headers, live_event.id)

    assert (await client.post(chat_url(), headers=player, json={"message": "x"})).status_code == 404


@pytest.mark.parametrize(
    "body", [{}, {"message": ""}, {"message": "x" * 8001}], ids=["missing", "empty", "too-long"]
)
async def test_chat_validation_errors_are_422(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], body: dict
) -> None:
    assert (await client.post(chat_url(), headers=player, json=body)).status_code == 422


async def test_message_at_the_length_limit_is_accepted(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.post(chat_url(), headers=player, json={"message": "x" * 8000})

    assert response.status_code == 200


async def test_chat_requires_authentication(client: AsyncClient) -> None:
    assert (await client.post(chat_url(), json={"message": "x"})).status_code == 401


# --- Rate limiting ---------------------------------------------------------------------------


async def test_seventh_message_in_a_window_is_429_with_retry_after(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], fake_llm: FakeLLMProvider
) -> None:
    for i in range(6):
        ok = await client.post(chat_url(), headers=player, json={"message": f"m{i}"})
        assert ok.status_code == 200, f"message {i + 1} was rejected"

    response = await client.post(chat_url(), headers=player, json={"message": "one too many"})

    assert response.status_code == 429
    assert int(response.headers["Retry-After"]) > 0
    assert len(fake_llm.calls) == 6


async def test_rate_limit_is_per_user(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], create_participant
) -> None:
    for i in range(6):
        await client.post(chat_url(), headers=player, json={"message": f"m{i}"})
    rival = await create_participant("rival")
    await client.post(f"{API}/event/enter", headers=rival)

    response = await client.post(chat_url(), headers=rival, json={"message": "my turn"})

    assert response.status_code == 200


async def test_rate_limit_does_not_apply_to_other_endpoints(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    for i in range(6):
        await client.post(chat_url(), headers=player, json={"message": f"m{i}"})

    assert (await client.get(f"{API}/tiers/1", headers=player)).status_code == 200
    assert (await client.get(f"{API}/me/progress", headers=player)).status_code == 200
