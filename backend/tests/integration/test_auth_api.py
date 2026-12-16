"""Integration tests: authentication (`POST /auth/login`) and bearer-token handling.

Covers ADR-0007: the token only identifies the subject; the database record decides whether
the caller is still allowed in.
"""

from __future__ import annotations

import uuid

import jwt
import pytest
from httpx import AsyncClient

from .support import (
    ADMIN_PASSWORD,
    ADMIN_USERNAME,
    API,
    PARTICIPANT_FORBIDDEN_KEYS,
    assert_no_secrets,
    bearer,
    execute_sql,
)

LOGIN = f"{API}/auth/login"


async def test_login_returns_bearer_token_and_profile(
    client: AsyncClient, admin_credentials: tuple[str, str]
) -> None:
    response = await client.post(
        LOGIN, json={"username": ADMIN_USERNAME, "password": ADMIN_PASSWORD}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and body["access_token"]
    assert set(body["user"]) == {"id", "username", "display_name", "role"}
    assert body["user"]["username"] == ADMIN_USERNAME
    assert body["user"]["role"] == "admin"
    assert_no_secrets(
        response.text, body, secrets=[ADMIN_PASSWORD], forbidden_keys=PARTICIPANT_FORBIDDEN_KEYS
    )


async def test_login_username_is_case_insensitive_and_trimmed(
    client: AsyncClient, admin_credentials: tuple[str, str]
) -> None:
    response = await client.post(
        LOGIN, json={"username": "  ADMIN ", "password": ADMIN_PASSWORD}
    )

    assert response.status_code == 200
    assert response.json()["user"]["username"] == ADMIN_USERNAME


async def test_issued_token_authenticates_follow_up_requests(
    client: AsyncClient, admin_credentials: tuple[str, str]
) -> None:
    token = (
        await client.post(LOGIN, json={"username": ADMIN_USERNAME, "password": ADMIN_PASSWORD})
    ).json()["access_token"]

    response = await client.get(f"{API}/me", headers=bearer(token))

    assert response.status_code == 200
    assert response.json()["username"] == ADMIN_USERNAME


@pytest.mark.parametrize(
    "username, password",
    [(ADMIN_USERNAME, "wrong-password"), ("nobody", "whatever")],
    ids=["wrong-password", "unknown-user"],
)
async def test_bad_credentials_are_401_and_indistinguishable(
    client: AsyncClient, admin_credentials: tuple[str, str], username: str, password: str
) -> None:
    response = await client.post(LOGIN, json={"username": username, "password": password})

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid username or password."}
    assert response.headers["WWW-Authenticate"] == "Bearer"


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"username": "admin"},
        {"password": "x"},
        {"username": "", "password": "x"},
        {"username": "admin", "password": ""},
        {"username": "a" * 51, "password": "x"},
        {"username": "admin", "password": "p" * 129},
    ],
    ids=["empty", "no-password", "no-username", "blank-username", "blank-password",
         "username-too-long", "password-too-long"],
)
async def test_login_validation_errors_are_422(client: AsyncClient, body: dict) -> None:
    response = await client.post(LOGIN, json=body)

    assert response.status_code == 422


async def test_inactive_account_with_correct_password_is_403(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    created = await client.post(
        f"{API}/admin/users", headers=admin_headers, json={"username": "dormant"}
    )
    password = created.json()["one_time_password"]
    # No API disables accounts yet, so set the status directly.
    await execute_sql("UPDATE users SET status = 'disabled' WHERE username = 'dormant'")

    response = await client.post(LOGIN, json={"username": "dormant", "password": password})

    assert response.status_code == 403
    assert response.json() == {"detail": "Account is not active."}


async def test_inactive_account_with_wrong_password_is_401_not_403(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    """The inactive status is only revealed to someone who already knows the password."""
    await client.post(f"{API}/admin/users", headers=admin_headers, json={"username": "dormant"})
    await execute_sql("UPDATE users SET status = 'disabled' WHERE username = 'dormant'")

    response = await client.post(LOGIN, json={"username": "dormant", "password": "guess"})

    assert response.status_code == 401


# --- Bearer token handling (exercised through GET /me) --------------------------------------


async def test_missing_bearer_token_is_401_with_bearer_challenge(client: AsyncClient) -> None:
    # FastAPI >= 0.12x answers a missing bearer token with 401 + WWW-Authenticate (it used to
    # be 403). Wrong *role* is still 403; see the admin "participants are forbidden" tests.
    response = await client.get(f"{API}/me")

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


@pytest.mark.parametrize(
    "header",
    ["Bearer not-a-jwt", "Bearer ", "Basic dXNlcjpwYXNz"],
    ids=["garbage-token", "empty-token", "wrong-scheme"],
)
async def test_malformed_authorization_is_401(client: AsyncClient, header: str) -> None:
    response = await client.get(f"{API}/me", headers={"Authorization": header})

    assert response.status_code == 401


async def test_token_signed_with_another_key_is_401(
    client: AsyncClient, admin_credentials: tuple[str, str]
) -> None:
    forged = jwt.encode(
        {"sub": str(uuid.uuid4()), "username": "admin", "role": "admin"},
        "some-other-secret",
        algorithm="HS256",
    )

    response = await client.get(f"{API}/me", headers=bearer(forged))

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid or expired token."}


async def test_valid_token_for_a_now_disabled_account_is_401(
    client: AsyncClient, create_participant
) -> None:
    headers = await create_participant("soon_disabled")
    await execute_sql("UPDATE users SET status = 'disabled' WHERE username = 'soon_disabled'")

    response = await client.get(f"{API}/me", headers=headers)

    assert response.status_code == 401
    assert response.json() == {"detail": "User account is no longer valid."}


async def test_valid_token_for_a_deleted_account_is_401(
    client: AsyncClient, create_participant
) -> None:
    headers = await create_participant("soon_gone")
    await execute_sql("DELETE FROM otp WHERE username = 'soon_gone'")
    await execute_sql("DELETE FROM users WHERE username = 'soon_gone'")

    response = await client.get(f"{API}/me", headers=headers)

    assert response.status_code == 401


async def test_role_is_read_from_the_database_not_the_token(
    client: AsyncClient, create_participant
) -> None:
    """Authorization follows the database row, not the role claim baked into the token: the
    same participant token gains admin access once the stored role is changed."""
    headers = await create_participant("promoted")
    assert (await client.get(f"{API}/admin/events", headers=headers)).status_code == 403

    await execute_sql("UPDATE users SET role = 'admin' WHERE username = 'promoted'")

    assert (await client.get(f"{API}/admin/events", headers=headers)).status_code == 200
