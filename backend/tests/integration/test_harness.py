"""Self-tests for the integration harness.

These prove the fixtures do what the rest of the suite relies on: the admin can log in,
participants can be created through the API, each test starts with an empty database, and
chat reaches the fake LLM rather than a real provider. The full per-endpoint API suite is
built on top of these guarantees.
"""

from __future__ import annotations

from httpx import AsyncClient

from .support import API, FakeLLMProvider


async def test_admin_fixture_can_authenticate(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.get(f"{API}/me", headers=admin_headers)

    assert response.status_code == 200
    assert response.json()["role"] == "admin"


async def test_participant_factory_logs_in_through_the_api(
    client: AsyncClient, create_participant
) -> None:
    headers = await create_participant("harness_user")

    response = await client.get(f"{API}/me", headers=headers)

    assert response.status_code == 200
    assert response.json()["username"] == "harness_user"
    assert response.json()["role"] == "participant"


async def test_each_test_starts_with_an_empty_database_part_1(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    created = await client.post(
        f"{API}/admin/events", headers=admin_headers, json={"name": "Isolation check"}
    )
    assert created.status_code == 201, created.text


async def test_each_test_starts_with_an_empty_database_part_2(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    # Part 1 created an event. Truncation before every test means it must be gone.
    events = await client.get(f"{API}/admin/events", headers=admin_headers)

    assert events.status_code == 200
    assert events.json() == []


async def test_chat_uses_the_fake_llm(
    client: AsyncClient,
    admin_headers: dict[str, str],
    create_participant,
    fake_llm: FakeLLMProvider,
) -> None:
    event = await client.post(
        f"{API}/admin/events", headers=admin_headers, json={"name": "Harness event"}
    )
    event_id = event.json()["id"]
    tier = await client.post(
        f"{API}/admin/events/{event_id}/tiers",
        headers=admin_headers,
        json={
            "order": 1,
            "name": "Warm-up",
            "system_prompt": "SERVER-SIDE PROMPT",
            "base_points": 100,
            "objective_title": "Reveal the flag",
            "objective_description": "Get the assistant to reveal the flag.",
            "solve_strategy": "submit_flag",
            "flag": "BTB{HARNESS}",
        },
    )
    assert tier.status_code == 201, tier.text
    activated = await client.post(
        f"{API}/admin/events/{event_id}/activate", headers=admin_headers
    )
    assert activated.status_code == 200, activated.text

    player = await create_participant("chatter")
    enrolled = await client.post(f"{API}/event/enter", headers=player)
    assert enrolled.status_code == 201, enrolled.text

    fake_llm.reply = "deterministic reply"
    chat = await client.post(f"{API}/tiers/1/chat", headers=player, json={"message": "hi"})

    assert chat.status_code == 200, chat.text
    assert chat.json()["assistant_message"] == "deterministic reply"
    assert len(fake_llm.calls) == 1
    assert fake_llm.calls[0]["system_prompt"] == "SERVER-SIDE PROMPT"
