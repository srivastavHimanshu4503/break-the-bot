"""User ORM model — SQLAlchemy 2.0 typed mapping for the `users` table.

This is the persistence representation of the `User` domain entity. The repository maps
between the two; the domain never imports this module. Enum columns are stored as their
lowercase string *values* with a CHECK constraint (`native_enum=False`) — portable across
databases and integrity-enforcing without a Postgres enum TYPE to migrate.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum as SAEnum, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.domain.value_objects.account_status import AccountStatus
from app.domain.value_objects.role import Role
from app.infrastructure.db.base import Base


class UserModel(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True, default=uuid.uuid4)

    # Normalized (lowercase) login identifier; unique enforces case-insensitive identity
    # because the application stores/looks up only normalized values.
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)

    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)

    role: Mapped[Role] = mapped_column(
        SAEnum(
            Role,
            name="user_role",
            native_enum=False,
            create_constraint=True,  # emit a DB CHECK so invalid values are rejected
            length=20,
            values_callable=lambda enum: [member.value for member in enum],
        ),
        nullable=False,
    )

    status: Mapped[AccountStatus] = mapped_column(
        SAEnum(
            AccountStatus,
            name="account_status",
            native_enum=False,
            create_constraint=True,  # emit a DB CHECK so invalid values are rejected
            length=20,
            values_callable=lambda enum: [member.value for member in enum],
        ),
        nullable=False,
        default=AccountStatus.ACTIVE,
    )

    must_change_password: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
