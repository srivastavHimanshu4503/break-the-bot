"""Idempotent admin bootstrap script.

Creates the initial admin account so the rest of the platform can be administered. Reuses
the same `CreateUser` use case the HTTP API uses — demonstrating that a use case which owns
its transaction (via the UnitOfWork) runs correctly with no web request involved.

Idempotent: if the username already exists, it does nothing and exits 0, so it is safe to
run repeatedly (e.g. in deployment automation).

Usage (from the backend image or a local venv):
    python scripts/create_admin.py --username admin
    python scripts/create_admin.py --username admin --password "<known-password>"

If --password is omitted, a strong password is generated and printed once. In all cases the
admin must change the password on first login.
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys

# Make the backend package importable regardless of the current working directory.
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.application.users.create_user import CreateUser, UsernameAlreadyExistsError  # noqa: E402
from app.domain.value_objects.role import Role  # noqa: E402
from app.infrastructure.db.engine import close_engine, get_sessionmaker, open_engine  # noqa: E402
from app.infrastructure.db.repositories.user_repository import SQLAlchemyUserRepository  # noqa: E402
from app.infrastructure.db.unit_of_work import SqlAlchemyUnitOfWork  # noqa: E402
from app.infrastructure.security.password_hasher import Argon2PasswordHasher  # noqa: E402


async def _run(username: str, password: str | None) -> int:
    open_engine()
    try:
        sessionmaker = get_sessionmaker()
        async with sessionmaker() as session:
            use_case = CreateUser(
                users=SQLAlchemyUserRepository(session),
                password_hasher=Argon2PasswordHasher(),
                uow=SqlAlchemyUnitOfWork(session),
            )
            try:
                result = await use_case.execute(
                    username=username, role=Role.ADMIN, password=password
                )
            except UsernameAlreadyExistsError:
                print(f"Admin '{username.strip().lower()}' already exists; nothing to do.")
                return 0

        print(f"Created admin '{result.user.username}'.")
        print(f"One-time password: {result.one_time_password}")
        print("This admin must change the password on first login.")
        return 0
    finally:
        await close_engine()


def main() -> None:
    parser = argparse.ArgumentParser(description="Create the initial admin user (idempotent).")
    parser.add_argument("--username", required=True, help="Admin username (case-insensitive).")
    parser.add_argument(
        "--password",
        default=None,
        help="Optional; if omitted a strong password is generated and printed.",
    )
    args = parser.parse_args()
    raise SystemExit(asyncio.run(_run(args.username, args.password)))


if __name__ == "__main__":
    main()
