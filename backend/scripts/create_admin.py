"""Idempotent admin bootstrap script.

Creates the initial admin account so the rest of the platform can be administered. It goes
through the `CreateAdmin` use case, which enforces the single-administrator rule (Issue #2)
while reusing the generic `CreateUser` for the actual creation.

Behavior:
- No administrator yet: creates it and prints the one-time password.
- Re-run for the SAME username: idempotent — prints "already exists; nothing to do" and
  exits 0 (safe for deployment automation).
- A DIFFERENT administrator already exists: refuses and exits 1 (we never create a second
  administrator).

Usage (from the backend image or a local venv):
    python scripts/create_admin.py --username admin
    python scripts/create_admin.py --username admin --password "<known-password>"

If --password is omitted, a strong password is generated and printed once. The administrator
signs in with the credentials provided/printed here.
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys

# Make the backend package importable regardless of the current working directory.
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.application.users.create_admin import CreateAdmin  # noqa: E402
from app.application.users.create_user import CreateUser, UsernameAlreadyExistsError  # noqa: E402
from app.domain.errors import AdminAlreadyExistsError  # noqa: E402
from app.infrastructure.db.engine import close_engine, get_sessionmaker, open_engine  # noqa: E402
from app.infrastructure.db.repositories.user_repository import SQLAlchemyUserRepository  # noqa: E402
from app.infrastructure.db.unit_of_work import SqlAlchemyUnitOfWork  # noqa: E402
from app.infrastructure.security.password_hasher import Argon2PasswordHasher  # noqa: E402
from app.infrastructure.db.repositories.otp_repository import (
    SQLAlchemyOTPRepository,
)


async def _run(username: str, password: str | None) -> int:
    open_engine()
    try:
        sessionmaker = get_sessionmaker()
        async with sessionmaker() as session:
            repo = SQLAlchemyUserRepository(session)
            otp_repo = SQLAlchemyOTPRepository(session)
            use_case = CreateAdmin(
                users=repo,
                create_user=CreateUser(
                    users=repo,
                    otp=otp_repo,
                    password_hasher=Argon2PasswordHasher(),
                    uow=SqlAlchemyUnitOfWork(session),
                ),
            )
            try:
                result = await use_case.execute(username=username, password=password)
            except AdminAlreadyExistsError:
                print("Administrator already exists.")
                print("Refusing to create another administrator.")
                print("Remove the existing administrator first if you intend to replace it.")
                return 1
            except UsernameAlreadyExistsError:
                print(f"Admin '{username.strip().lower()}' already exists; nothing to do.")
                return 0

        print(f"Created admin '{result.user.username}'.")
        print(f"One-time password: {result.one_time_password}")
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
