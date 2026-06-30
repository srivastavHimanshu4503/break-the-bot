"""User domain entity.

A framework-free representation of a participant or administrator. It knows nothing about
SQLAlchemy, FastAPI, or any hashing/JWT library — those live in infrastructure behind
ports. The ORM model (infrastructure) maps to and from this entity; API request/response
schemas (delivery) are a third, separate representation.

Conventions (from the recorded milestone decisions):
- `username` is the NORMALIZED, lowercase login identifier. Case-insensitive uniqueness and
  login are achieved by normalizing at the application boundary before values reach here.
- `display_name` is user-controlled and defaults to the username at account creation.
- `password_hash` is the stored hash produced by the PasswordHasher port; plaintext
  passwords never reach the domain.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from app.domain.value_objects.account_status import AccountStatus
from app.domain.value_objects.role import Role


@dataclass
class User:
    """A platform user (participant or admin)."""

    id: UUID
    username: str  # normalized lowercase
    display_name: str
    password_hash: str
    role: Role
    status: AccountStatus
    must_change_password: bool
    created_at: datetime
    updated_at: datetime

    @property
    def is_admin(self) -> bool:
        return self.role is Role.ADMIN

    @property
    def can_authenticate(self) -> bool:
        """Only ACTIVE accounts may log in or use an issued token."""
        return self.status is AccountStatus.ACTIVE
