"""Integration tests: admin user management (`/admin/users`)."""

from __future__ import annotations

import pytest
from httpx import AsyncClient

from .support import API, execute_sql, login

USERS = f"{API}/admin/users"


async def test_create_participant_returns_profile_and_one_time_password(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.post(USERS, headers=admin_headers, json={"username": "alice"})

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"user", "one_time_password"}
    assert set(body["user"]) == {"id", "username", "display_name", "role", "status"}
    assert body["user"]["username"] == "alice"
    assert body["user"]["display_name"] == "alice"  # defaults to the username
    assert body["user"]["role"] == "participant"
    assert body["user"]["status"] == "active"
    assert len(body["one_time_password"]) == 16


async def test_created_participant_can_log_in_with_the_one_time_password(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    created = await client.post(USERS, headers=admin_headers, json={"username": "alice"})

    token = await login(client, "alice", created.json()["one_time_password"])

    assert token


async def test_username_is_normalized_to_lowercase(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.post(USERS, headers=admin_headers, json={"username": "  Alice "})

    assert response.status_code == 201
    assert response.json()["user"]["username"] == "alice"


async def test_explicit_display_name_is_used(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.post(
        USERS, headers=admin_headers, json={"username": "alice", "display_name": "Neo"}
    )

    assert response.json()["user"]["display_name"] == "Neo"


async def test_password_is_stored_as_argon2_hash_only(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    created = await client.post(USERS, headers=admin_headers, json={"username": "alice"})
    otp = created.json()["one_time_password"]

    [(password_hash,)] = await execute_sql(
        "SELECT password_hash FROM users WHERE username = 'alice'"
    )

    assert password_hash.startswith("$argon2id$")
    assert otp not in password_hash


@pytest.mark.parametrize("username", ["alice", "ALICE", " alice "])
async def test_duplicate_username_is_409_case_insensitively(
    client: AsyncClient, admin_headers: dict[str, str], username: str
) -> None:
    await client.post(USERS, headers=admin_headers, json={"username": "alice"})

    response = await client.post(USERS, headers=admin_headers, json={"username": username})

    assert response.status_code == 409
    assert response.json() == {"detail": "Username already exists."}


async def test_duplicate_display_name_is_409(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    await client.post(USERS, headers=admin_headers, json={"username": "alice", "display_name": "Neo"})

    response = await client.post(
        USERS, headers=admin_headers, json={"username": "bob", "display_name": "Neo"}
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "That display name is already taken."}


async def test_whitespace_only_username_is_422(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.post(USERS, headers=admin_headers, json={"username": "   "})

    assert response.status_code == 422
    assert response.json() == {"detail": "Invalid username."}


@pytest.mark.parametrize(
    "body",
    [{}, {"username": ""}, {"username": "a" * 51}, {"username": "ok", "display_name": "d" * 101}],
    ids=["missing", "empty", "too-long", "display-name-too-long"],
)
async def test_create_validation_errors_are_422(
    client: AsyncClient, admin_headers: dict[str, str], body: dict
) -> None:
    assert (await client.post(USERS, headers=admin_headers, json=body)).status_code == 422


async def test_http_api_cannot_create_admins(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    """There is no role field; extra fields are ignored and the account is a participant."""
    response = await client.post(
        USERS, headers=admin_headers, json={"username": "sneaky", "role": "admin"}
    )

    assert response.status_code == 201
    assert response.json()["user"]["role"] == "participant"


async def test_list_returns_participants_only_with_their_one_time_password(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    alice = (await client.post(USERS, headers=admin_headers, json={"username": "alice"})).json()
    bob = (await client.post(USERS, headers=admin_headers, json={"username": "bob"})).json()

    response = await client.get(USERS, headers=admin_headers)

    assert response.status_code == 200
    rows = {row["username"]: row for row in response.json()}
    assert set(rows) == {"alice", "bob"}  # the admin is not listed
    assert set(rows["alice"]) == {
        "id", "username", "display_name", "role", "status", "one_time_password"
    }
    assert rows["alice"]["one_time_password"] == alice["one_time_password"]
    assert rows["bob"]["one_time_password"] == bob["one_time_password"]
    assert all("password_hash" not in row for row in rows.values())


async def test_one_time_password_is_cleared_at_first_sign_in(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    created = await client.post(USERS, headers=admin_headers, json={"username": "alice"})
    otp = created.json()["one_time_password"]
    await client.post(USERS, headers=admin_headers, json={"username": "bob"})

    await login(client, "alice", otp)

    rows = {row["username"]: row for row in (await client.get(USERS, headers=admin_headers)).json()}
    assert rows["alice"]["one_time_password"] is None
    assert rows["bob"]["one_time_password"] is not None  # bob hasn't signed in yet
    [(stored,)] = await execute_sql(
        "SELECT count(*) FROM otp o JOIN users u ON u.id = o.user_id WHERE u.username = 'alice'"
    )
    assert stored == 0


async def test_password_keeps_working_after_the_one_time_password_is_cleared(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    created = await client.post(USERS, headers=admin_headers, json={"username": "alice"})
    otp = created.json()["one_time_password"]

    await login(client, "alice", otp)
    second = await login(client, "alice", otp)

    assert second


async def test_failed_sign_in_keeps_the_one_time_password(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    await client.post(USERS, headers=admin_headers, json={"username": "alice"})

    failed = await client.post(
        f"{API}/auth/login", json={"username": "alice", "password": "wrong"}
    )

    assert failed.status_code == 401
    [row] = (await client.get(USERS, headers=admin_headers)).json()
    assert row["one_time_password"] is not None


async def test_list_is_empty_when_there_are_no_participants(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await client.get(USERS, headers=admin_headers)

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.parametrize(
    "method, body", [("POST", {"username": "x"}), ("GET", None)], ids=["create", "list"]
)
async def test_participants_are_forbidden(
    client: AsyncClient, create_participant, method: str, body: dict | None
) -> None:
    headers = await create_participant("alice")

    response = await client.request(method, USERS, headers=headers, json=body)

    assert response.status_code == 403
    assert response.json() == {"detail": "Admin privileges are required."}


@pytest.mark.parametrize(
    "method, body", [("POST", {"username": "x"}), ("GET", None)], ids=["create", "list"]
)
async def test_unauthenticated_requests_are_forbidden(
    client: AsyncClient, method: str, body: dict | None
) -> None:
    assert (await client.request(method, USERS, json=body)).status_code == 403
