"""Integration tests: self-service profile endpoints (`/me`, `/me/display-name`, `/me/progress`)."""

from __future__ import annotations

import pytest
from httpx import AsyncClient

from .support import API, LiveEvent, assert_no_secrets, end_event, execute_sql, submit_flag

ME = f"{API}/me"
DISPLAY_NAME = f"{API}/me/display-name"
PROGRESS = f"{API}/me/progress"


# --- GET /me ---------------------------------------------------------------------------------


async def test_me_returns_profile_without_credentials(
    client: AsyncClient, create_participant
) -> None:
    headers = await create_participant("alice")

    response = await client.get(ME, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"id", "username", "display_name", "role", "status"}
    assert body["username"] == "alice"
    assert body["display_name"] == "alice"
    assert body["role"] == "participant"
    assert body["status"] == "active"
    assert_no_secrets(response.text, body)


async def test_me_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(ME)).status_code == 401


# --- PATCH /me/display-name ------------------------------------------------------------------


async def test_update_display_name(client: AsyncClient, create_participant) -> None:
    headers = await create_participant("alice")

    response = await client.patch(
        DISPLAY_NAME, headers=headers, json={"display_name": "Alice the Breaker"}
    )

    assert response.status_code == 200
    assert response.json()["display_name"] == "Alice the Breaker"
    assert (await client.get(ME, headers=headers)).json()["display_name"] == "Alice the Breaker"


async def test_update_display_name_to_own_current_name_is_allowed(
    client: AsyncClient, create_participant
) -> None:
    headers = await create_participant("alice")

    response = await client.patch(DISPLAY_NAME, headers=headers, json={"display_name": "alice"})

    assert response.status_code == 200


async def test_display_name_taken_by_someone_else_is_409(
    client: AsyncClient, create_participant
) -> None:
    alice = await create_participant("alice")
    bob = await create_participant("bob")
    await client.patch(DISPLAY_NAME, headers=alice, json={"display_name": "Neo"})

    response = await client.patch(DISPLAY_NAME, headers=bob, json={"display_name": "Neo"})

    assert response.status_code == 409
    assert response.json() == {"detail": "That display name is already taken."}


async def test_whitespace_only_display_name_is_422(
    client: AsyncClient, create_participant
) -> None:
    headers = await create_participant("alice")

    response = await client.patch(DISPLAY_NAME, headers=headers, json={"display_name": "   "})

    assert response.status_code == 422
    assert response.json() == {"detail": "Display name must not be blank."}


@pytest.mark.parametrize(
    "body",
    [{}, {"display_name": ""}, {"display_name": "x" * 101}],
    ids=["missing", "empty", "too-long"],
)
async def test_display_name_validation_errors_are_422(
    client: AsyncClient, create_participant, body: dict
) -> None:
    headers = await create_participant("alice")

    assert (await client.patch(DISPLAY_NAME, headers=headers, json=body)).status_code == 422


async def test_update_display_name_requires_authentication(client: AsyncClient) -> None:
    response = await client.patch(DISPLAY_NAME, json={"display_name": "x"})

    assert response.status_code == 401


# --- GET /me/progress ------------------------------------------------------------------------


async def test_progress_without_live_event_is_404(
    client: AsyncClient, create_participant
) -> None:
    headers = await create_participant("alice")

    response = await client.get(PROGRESS, headers=headers)

    assert response.status_code == 404
    assert response.json() == {"detail": "No live event."}


async def test_progress_when_not_enrolled_is_409(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> None:
    headers = await create_participant("bob")

    response = await client.get(PROGRESS, headers=headers)

    assert response.status_code == 409


async def test_progress_after_enrolling(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.get(PROGRESS, headers=player)

    assert response.status_code == 200
    assert response.json() == {
        "event_id": live_event.id,
        "current_unlocked_tier": 1,
        "total_score": 0,
        "badges": [],
    }


async def test_progress_total_score_sums_own_solves_only(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], create_participant
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))
    await submit_flag(client, player, 2, live_event.flag(2))
    rival = await create_participant("rival")
    await client.post(f"{API}/event/enter", headers=rival)
    await submit_flag(client, rival, 1, live_event.flag(1))

    mine = (await client.get(PROGRESS, headers=player)).json()
    theirs = (await client.get(PROGRESS, headers=rival)).json()

    assert mine["total_score"] == 300
    assert mine["current_unlocked_tier"] == 3
    assert theirs["total_score"] == 100


async def test_progress_total_matches_database_sum(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))

    [(db_total,)] = await execute_sql(
        "SELECT COALESCE(SUM(tc.awarded_points), 0) FROM tier_completions tc "
        "JOIN participations p ON p.id = tc.participation_id "
        "JOIN users u ON u.id = p.user_id WHERE u.username = 'alice'"
    )

    assert (await client.get(PROGRESS, headers=player)).json()["total_score"] == db_total


async def test_progress_ignores_ended_events(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str],
    admin_headers: dict[str, str],
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))
    await end_event(client, admin_headers, live_event.id)

    assert (await client.get(PROGRESS, headers=player)).status_code == 404


async def test_progress_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(PROGRESS)).status_code == 401
