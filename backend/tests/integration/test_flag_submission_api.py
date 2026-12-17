"""Integration tests: flag submission, scoring, and unlock (`POST /tiers/{order}/submit`).

Covers ADR-0011 (exact-match flag validation), ADR-0004 (hints-only scoring), and ADR-0008
(score frozen at solve time, scored once).
"""

from __future__ import annotations

import pytest
from httpx import AsyncClient

from .support import (
    API,
    LiveEvent,
    activate,
    add_hint,
    add_tier,
    assert_no_secrets,
    create_event,
    end_event,
    enroll,
    execute_sql,
    submit_flag,
)


def submit_url(order: int = 1) -> str:
    return f"{API}/tiers/{order}/submit"


async def completions_count() -> int:
    [(count,)] = await execute_sql("SELECT count(*) FROM tier_completions")
    return count


async def reveal(client: AsyncClient, player: dict[str, str], live_event: LiveEvent,
                 order: int, index: int) -> None:
    hint = live_event.hints[order][index]
    response = await client.post(
        f"{API}/tiers/{live_event.tier_id(order)}/hints/{hint['id']}/reveal", headers=player
    )
    assert response.status_code == 200, response.text


# --- Outcomes --------------------------------------------------------------------------------


async def test_wrong_flag_is_a_normal_200_outcome(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.post(submit_url(), headers=player, json={"flag": "BTB{WRONG}"})

    assert response.status_code == 200
    assert response.json() == {"correct": False, "already_solved": False, "awarded_points": None, "badges_awarded": []}
    assert await completions_count() == 0
    assert_no_secrets(response.text, response.json(), secrets=live_event.secrets)


async def test_correct_flag_awards_base_points_and_unlocks_next_tier(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.post(submit_url(), headers=player, json={"flag": live_event.flag(1)})

    assert response.status_code == 200
    assert response.json() == {
        "correct": True, "already_solved": False, "awarded_points": 100,
        "badges_awarded": ["clean_break", "first_blood", "first_break"],
    }
    assert_no_secrets(response.text, response.json(), secrets=live_event.secrets)
    progress = (await client.get(f"{API}/me/progress", headers=player)).json()
    assert (progress["current_unlocked_tier"], progress["total_score"]) == (2, 100)
    assert (await client.get(f"{API}/tiers/2", headers=player)).status_code == 200


async def test_surrounding_whitespace_is_ignored(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    result = await submit_flag(client, player, 1, f"  {live_event.flag(1)}\n")

    assert result["correct"] is True


@pytest.mark.parametrize(
    "attempt", ["btb{tier_1}", "BTB{TIER_1 }", "BTB{TIER_1}x", "BTB{TIER_2}"],
    ids=["wrong-case", "inner-space", "suffix", "other-tier-flag"],
)
async def test_comparison_is_exact(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], attempt: str
) -> None:
    assert (await submit_flag(client, player, 1, attempt))["correct"] is False


async def test_resubmitting_a_solved_tier_awards_nothing_more(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))

    again = await submit_flag(client, player, 1, live_event.flag(1))

    assert again == {"correct": True, "already_solved": True, "awarded_points": None, "badges_awarded": []}
    assert await completions_count() == 1
    progress = (await client.get(f"{API}/me/progress", headers=player)).json()
    assert (progress["current_unlocked_tier"], progress["total_score"]) == (2, 100)


async def test_wrong_flag_on_a_solved_tier_is_reported_as_wrong(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))

    again = await submit_flag(client, player, 1, "BTB{WRONG}")

    assert again == {"correct": False, "already_solved": True, "awarded_points": None, "badges_awarded": []}
    assert await completions_count() == 1
    progress = (await client.get(f"{API}/me/progress", headers=player)).json()
    assert progress["total_score"] == 100


async def test_solving_the_last_tier(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    for order in (1, 2, 3):
        assert (await submit_flag(client, player, order, live_event.flag(order)))["correct"]

    progress = (await client.get(f"{API}/me/progress", headers=player)).json()
    assert progress["total_score"] == 600
    assert progress["current_unlocked_tier"] == 4
    assert [t["order"] for t in (await client.get(f"{API}/tiers", headers=player)).json()] == [1, 2, 3]


# --- Scoring (ADR-0004, ADR-0008) -------------------------------------------------------------


async def test_revealed_hint_penalties_are_subtracted(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await reveal(client, player, live_event, 1, 0)
    await reveal(client, player, live_event, 1, 1)

    result = await submit_flag(client, player, 1, live_event.flag(1))

    assert result["awarded_points"] == 100 - 25 - 10


async def test_score_is_floored_at_zero(
    client: AsyncClient, admin_headers: dict[str, str], create_participant
) -> None:
    event = await create_event(client, admin_headers, "Expensive hints")
    tier = await add_tier(client, admin_headers, event["id"], 1, base_points=10)
    hint = await add_hint(client, admin_headers, tier["id"], 1, penalty_points=25)
    await activate(client, admin_headers, event["id"])
    player = await create_participant("alice")
    await enroll(client, player)
    await client.post(f"{API}/tiers/{tier['id']}/hints/{hint['id']}/reveal", headers=player)

    result = await submit_flag(client, player, 1, tier["flag"])

    assert result["awarded_points"] == 0


async def test_only_hints_of_the_solved_tier_count(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))
    await reveal(client, player, live_event, 2, 0)  # tier 2 hint, penalty 50

    result = await submit_flag(client, player, 2, live_event.flag(2))

    assert result["awarded_points"] == 200 - 50
    total = (await client.get(f"{API}/me/progress", headers=player)).json()["total_score"]
    assert total == 100 + 150


async def test_score_is_frozen_after_the_solve(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))
    # Revealing a hint after solving, and raising the hint penalty, change nothing.
    await reveal(client, player, live_event, 1, 0)
    hint = live_event.hints[1][0]
    await client.put(
        f"{API}/admin/hints/{hint['id']}", headers=admin_headers,
        json={"text": hint["text"], "penalty_points": 99},
    )

    detail = (await client.get(f"{API}/tiers/1", headers=player)).json()
    progress = (await client.get(f"{API}/me/progress", headers=player)).json()

    assert detail["completion"]["base_points"] == 100
    assert detail["completion"]["penalty_points"] == 0
    assert detail["completion"]["awarded_points"] == 100
    assert progress["total_score"] == 100


async def test_completion_snapshot_is_consistent_in_the_database(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await reveal(client, player, live_event, 1, 0)
    await submit_flag(client, player, 1, live_event.flag(1))

    [(base, penalty, awarded)] = await execute_sql(
        "SELECT base_points, penalty_points, awarded_points FROM tier_completions"
    )

    assert (base, penalty, awarded) == (100, 25, 75)
    assert awarded == max(0, base - penalty)


# --- Gating and validation -------------------------------------------------------------------


async def test_submitting_to_a_locked_tier_is_403(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    response = await client.post(submit_url(2), headers=player, json={"flag": live_event.flag(2)})

    assert response.status_code == 403
    assert await completions_count() == 0


async def test_submitting_to_an_unknown_tier_is_404(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    assert (await client.post(submit_url(99), headers=player, json={"flag": "x"})).status_code == 404


async def test_submitting_when_not_enrolled_is_409(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> None:
    headers = await create_participant("bob")

    response = await client.post(submit_url(), headers=headers, json={"flag": live_event.flag(1)})

    assert response.status_code == 409


async def test_submitting_without_live_event_is_404(
    client: AsyncClient, admin_headers: dict[str, str], live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    await end_event(client, admin_headers, live_event.id)

    response = await client.post(submit_url(), headers=player, json={"flag": live_event.flag(1)})

    assert response.status_code == 404


@pytest.mark.parametrize(
    "body", [{}, {"flag": ""}, {"flag": "x" * 513}], ids=["missing", "empty", "too-long"]
)
async def test_submission_validation_errors_are_422(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], body: dict
) -> None:
    assert (await client.post(submit_url(), headers=player, json=body)).status_code == 422


async def test_submission_requires_authentication(client: AsyncClient) -> None:
    assert (await client.post(submit_url(), json={"flag": "x"})).status_code == 401
