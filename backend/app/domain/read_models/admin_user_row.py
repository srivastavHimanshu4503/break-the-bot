from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID

from app.domain.value_objects.account_status import AccountStatus
from app.domain.value_objects.role import Role


@dataclass(slots=True, frozen=True)
class AdminUserRowProjection:
    id: UUID
    username: str
    display_name: str
    role: Role
    status: AccountStatus
    one_time_password: str | None