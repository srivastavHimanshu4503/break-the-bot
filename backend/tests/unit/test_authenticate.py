"""Unit tests for AuthenticateUser, focused on clearing the one-time password at first sign-in."""

from __future__ import annotations

import threading
import uuid
from datetime import datetime, timezone

import pytest

from app.application.auth.authenticate import (
    AuthenticateUser,
    AuthenticationError,
    InactiveAccountError,
)
from app.domain.entities.user import User
from app.domain.value_objects.account_status import AccountStatus
from app.domain.value_objects.role import Role

NOW = datetime.now(timezone.utc)


def make_user(status: AccountStatus = AccountStatus.ACTIVE) -> User:
    return User(
        id=uuid.uuid4(),
        username="alice",
        display_name="alice",
        password_hash="hash:secret",
        role=Role.PARTICIPANT,
        status=status,
        created_at=NOW,
        updated_at=NOW,
    )


class FakeUsers:
    def __init__(self, user: User | None) -> None:
        self.user = user

    async def get_by_username(self, username: str) -> User | None:
        return self.user if self.user and self.user.username == username else None


class FakeHasher:
    def verify_password(self, password: str, password_hash: str) -> bool:
        return password_hash == f"hash:{password}"


class FakeTokens:
    def create_access_token(self, *, subject: str, username: str, role: Role) -> str:
        return f"token-for-{subject}"


class FakeOTPs:
    def __init__(self, stored_for: set[uuid.UUID]) -> None:
        self.stored_for = stored_for
        self.delete_calls: list[uuid.UUID] = []

    async def delete_for_user(self, user_id: uuid.UUID) -> bool:
        self.delete_calls.append(user_id)
        if user_id in self.stored_for:
            self.stored_for.discard(user_id)
            return True
        return False


class FakeUoW:
    def __init__(self) -> None:
        self.commits = 0

    async def commit(self) -> None:
        self.commits += 1

    async def rollback(self) -> None:  # pragma: no cover - not used
        pass


def build(user: User | None, otp_stored: bool = True):
    otps = FakeOTPs({user.id} if user and otp_stored else set())
    uow = FakeUoW()
    use_case = AuthenticateUser(
        users=FakeUsers(user),
        password_hasher=FakeHasher(),
        token_service=FakeTokens(),
        otp=otps,
        uow=uow,
    )
    return use_case, otps, uow


async def test_first_sign_in_deletes_the_one_time_password_and_commits() -> None:
    user = make_user()
    use_case, otps, uow = build(user)

    result = await use_case.execute(username="alice", password="secret")

    assert result.access_token == f"token-for-{user.id}"
    assert otps.stored_for == set()
    assert uow.commits == 1


async def test_later_sign_ins_do_not_write() -> None:
    user = make_user()
    use_case, otps, uow = build(user, otp_stored=False)

    await use_case.execute(username="alice", password="secret")

    assert otps.delete_calls == [user.id]
    assert uow.commits == 0


async def test_wrong_password_leaves_the_one_time_password() -> None:
    user = make_user()
    use_case, otps, uow = build(user)

    with pytest.raises(AuthenticationError):
        await use_case.execute(username="alice", password="wrong")

    assert otps.delete_calls == []
    assert uow.commits == 0


async def test_unknown_user_does_not_touch_storage() -> None:
    use_case, otps, uow = build(None)

    with pytest.raises(AuthenticationError):
        await use_case.execute(username="nobody", password="secret")

    assert otps.delete_calls == []


async def test_inactive_account_keeps_the_one_time_password() -> None:
    user = make_user(status=AccountStatus.DISABLED)
    use_case, otps, uow = build(user)

    with pytest.raises(InactiveAccountError):
        await use_case.execute(username="alice", password="secret")

    assert otps.delete_calls == []
    assert uow.commits == 0


class ThreadRecordingHasher(FakeHasher):
    def __init__(self) -> None:
        self.thread: int | None = None

    def verify_password(self, password: str, password_hash: str) -> bool:
        self.thread = threading.get_ident()
        return super().verify_password(password, password_hash)


async def test_password_is_verified_off_the_event_loop_thread() -> None:
    # Regression: Argon2 on the event loop stalled every request during a login burst
    # (tests/load/rehearsal.py). The check must run in a worker thread.
    use_case, *_ = build(make_user())
    hasher = ThreadRecordingHasher()
    use_case._password_hasher = hasher

    await use_case.execute(username="alice", password="secret")

    assert hasher.thread is not None
    assert hasher.thread != threading.get_ident()


async def test_a_wrong_password_is_still_refused_from_the_worker_thread() -> None:
    use_case, *_ = build(make_user())
    use_case._password_hasher = ThreadRecordingHasher()

    with pytest.raises(AuthenticationError):
        await use_case.execute(username="alice", password="wrong")
