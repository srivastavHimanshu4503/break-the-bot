"""Integration tests: leaderboards (`GET /leaderboard`, `GET /admin/leaderboard`).

Covers ADR-0009: computed on read from frozen scores, ranked by total score with ties broken
by the earliest deciding solve, scoped to the live event, and minimal in what it exposes.
"""

from __future__ import annotations

from httpx import AsyncClient

from .support import (
    API,
    LiveEvent,
    activate,
    add_tier,
    assert_no_secrets,
    create_event,
    end_event,
    enroll,
    execute_sql,
    submit_flag,
)

BOARD = f"{API}/leaderboard"
ADMIN_BOARD = f"{API}/admin/leaderboard"

ENTRY_KEYS = {"rank", "user_id", "display_name", "total_score", "is_me"}


async def enrolled(client: AsyncClient, create_participant, username: str) -> dict[str, str]:
    headers = await create_participant(username)
    await enroll(client, headers)
    return headers


def standings(body: dict) -> list[tuple[int, str, int]]:
    return [(e["rank"], e["display_name"], e["total_score"]) for e in body["entries"]]


async def test_ranks_by_total_score_and_includes_zero_scorers(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], create_participant
) -> None:
    bob = await enrolled(client, create_participant, "bob")
    await enrolled(client, create_participant, "carol")
    await submit_flag(client, player, 1, live_event.flag(1))
    await submit_flag(client, player, 2, live_event.flag(2))
    await submit_flag(client, bob, 1, live_event.flag(1))

    response = await client.get(BOARD, headers=player)

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"event", "entries", "me"}
    assert body["event"] == {"id": live_event.id, "name": "Live event"}
    assert standings(body) == [(1, "alice", 300), (2, "bob", 100), (3, "carol", 0)]


async def test_equal_scores_are_ranked_by_earliest_solve(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], create_participant
) -> None:
    bob = await enrolled(client, create_participant, "bob")
    await submit_flag(client, bob, 1, live_event.flag(1))  # bob solves first
    await submit_flag(client, player, 1, live_event.flag(1))

    body = (await client.get(BOARD, headers=player)).json()

    assert standings(body) == [(1, "bob", 100), (2, "alice", 100)]


async def test_equal_zero_scores_are_ordered_by_username(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> None:
    zed = await enrolled(client, create_participant, "zed")
    await enrolled(client, create_participant, "amy")

    body = (await client.get(BOARD, headers=zed)).json()

    assert [e["display_name"] for e in body["entries"]] == ["amy", "zed"]
    assert [e["rank"] for e in body["entries"]] == [1, 2]


async def test_callers_row_is_flagged_and_summarized(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], create_participant
) -> None:
    bob = await enrolled(client, create_participant, "bob")
    await submit_flag(client, bob, 1, live_event.flag(1))

    body = (await client.get(BOARD, headers=player)).json()

    flagged = [e["display_name"] for e in body["entries"] if e["is_me"]]
    assert flagged == ["alice"]
    assert body["me"] == {"rank": 2, "total_score": 0}


async def test_caller_not_on_the_board_gets_null_me(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], create_participant
) -> None:
    outsider = await create_participant("outsider")

    body = (await client.get(BOARD, headers=outsider)).json()

    assert body["me"] is None
    assert not any(e["is_me"] for e in body["entries"])


async def test_board_uses_display_names_and_exposes_nothing_else(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    await client.patch(f"{API}/me/display-name", headers=player, json={"display_name": "Neo"})
    await submit_flag(client, player, 1, live_event.flag(1))

    response = await client.get(BOARD, headers=player)

    [entry] = response.json()["entries"]
    assert set(entry) == ENTRY_KEYS
    assert entry["display_name"] == "Neo"
    assert "alice" not in response.text  # the username is never shown
    assert_no_secrets(response.text, response.json(), secrets=live_event.secrets)


async def test_hint_penalties_are_reflected_in_the_board(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    hint = live_event.hints[1][0]
    await client.post(
        f"{API}/tiers/{live_event.tier_id(1)}/hints/{hint['id']}/reveal", headers=player
    )
    await submit_flag(client, player, 1, live_event.flag(1))

    body = (await client.get(BOARD, headers=player)).json()

    assert body["entries"][0]["total_score"] == 75


async def test_board_totals_match_the_database(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str], create_participant
) -> None:
    bob = await enrolled(client, create_participant, "bob")
    await submit_flag(client, player, 1, live_event.flag(1))
    await submit_flag(client, bob, 1, live_event.flag(1))
    await submit_flag(client, bob, 2, live_event.flag(2))

    rows = await execute_sql(
        "SELECT u.display_name, COALESCE(SUM(tc.awarded_points), 0) AS total "
        "FROM participations p JOIN users u ON u.id = p.user_id "
        "LEFT JOIN tier_completions tc ON tc.participation_id = p.id "
        "GROUP BY u.id, u.display_name"
    )
    body = (await client.get(BOARD, headers=player)).json()

    assert {e["display_name"]: e["total_score"] for e in body["entries"]} == {
        name: total for name, total in rows
    }


async def test_only_the_live_event_is_ranked(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
    create_participant,
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))
    await end_event(client, admin_headers, live_event.id)
    nxt = await create_event(client, admin_headers, "Next event")
    await add_tier(client, admin_headers, nxt["id"], 1)
    await activate(client, admin_headers, nxt["id"])
    bob = await enrolled(client, create_participant, "bob")

    body = (await client.get(BOARD, headers=bob)).json()

    assert body["event"]["name"] == "Next event"
    assert standings(body) == [(1, "bob", 0)]


async def test_no_live_event_is_404(client: AsyncClient, create_participant) -> None:
    headers = await create_participant("alice")

    response = await client.get(BOARD, headers=headers)

    assert response.status_code == 404
    assert response.json() == {"detail": "No live event."}


async def test_live_event_with_no_participants_has_an_empty_board(
    client: AsyncClient, live_event: LiveEvent, create_participant
) -> None:
    headers = await create_participant("alice")

    body = (await client.get(BOARD, headers=headers)).json()

    assert body["entries"] == []
    assert body["me"] is None


async def test_leaderboard_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(BOARD)).status_code == 401


# --- Admin leaderboard -----------------------------------------------------------------------


async def test_admin_board_matches_the_participant_board(
    client: AsyncClient,
    admin_headers: dict[str, str],
    live_event: LiveEvent,
    player: dict[str, str],
) -> None:
    await submit_flag(client, player, 1, live_event.flag(1))

    admin_view = await client.get(ADMIN_BOARD, headers=admin_headers)
    player_view = await client.get(BOARD, headers=player)

    assert admin_view.status_code == 200
    assert standings(admin_view.json()) == standings(player_view.json())
    assert admin_view.json()["me"] is None


async def test_admin_board_without_live_event_is_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    assert (await client.get(ADMIN_BOARD, headers=admin_headers)).status_code == 404


async def test_admin_board_is_forbidden_to_participants(
    client: AsyncClient, live_event: LiveEvent, player: dict[str, str]
) -> None:
    assert (await client.get(ADMIN_BOARD, headers=player)).status_code == 403


async def test_admin_board_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(ADMIN_BOARD)).status_code == 401
