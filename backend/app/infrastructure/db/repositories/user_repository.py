"""SQLAlchemy implementation of the UserRepository port.

Operates on a request-scoped AsyncSession (provided by the caller). It deliberately does
NOT commit — transaction boundaries are owned by the use case (Unit of Work). It maps
between the ORM `UserModel` and the domain `User` entity so the domain stays free of
SQLAlchemy.

Usernames are normalized to lowercase here as the persistence-boundary guardian of the
case-insensitive-identity invariant (recorded decision), independent of any caller.
"""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.user import User
from app.domain.value_objects.account_status import AccountStatus
from app.domain.value_objects.role import Role
from app.infrastructure.db.models.user import UserModel


class SQLAlchemyUserRepository:
    """Concrete UserRepository backed by SQLAlchemy/PostgreSQL."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    @staticmethod
    def _to_entity(model: UserModel) -> User:
        """Map an ORM row to a framework-free domain entity."""
        return User(
            id=model.id,
            username=model.username,
            display_name=model.display_name,
            password_hash=model.password_hash,
            role=model.role,
            status=model.status,
            must_change_password=model.must_change_password,
            created_at=model.created_at,
            updated_at=model.updated_at,
        )

    async def get_by_id(self, user_id: UUID) -> User | None:
        model = await self._session.get(UserModel, user_id)
        return self._to_entity(model) if model is not None else None

    async def get_by_username(self, username: str) -> User | None:
        stmt = select(UserModel).where(UserModel.username == username.lower())
        model = (await self._session.execute(stmt)).scalar_one_or_none()
        return self._to_entity(model) if model is not None else None

    async def exists_by_username(self, username: str) -> bool:
        stmt = select(UserModel.id).where(UserModel.username == username.lower())
        return (await self._session.execute(stmt)).first() is not None

    async def create_user(
        self,
        *,
        username: str,
        display_name: str,
        password_hash: str,
        role: Role,
        status: AccountStatus,
        must_change_password: bool,
    ) -> User:
        model = UserModel(
            username=username.lower(),
            display_name=display_name,
            password_hash=password_hash,
            role=role,
            status=status,
            must_change_password=must_change_password,
        )
        self._session.add(model)
        # Flush to assign the PK and run server defaults, then refresh to read them back.
        # We do NOT commit — the use case owns the transaction boundary.
        await self._session.flush()
        await self._session.refresh(model)
        return self._to_entity(model)

    async def update_password(
        self, user_id: UUID, new_password_hash: str, *, must_change_password: bool
    ) -> None:
        await self._session.execute(
            update(UserModel)
            .where(UserModel.id == user_id)
            .values(
                password_hash=new_password_hash,
                must_change_password=must_change_password,
                updated_at=func.now(),
            )
        )

    async def update_display_name(self, user_id: UUID, display_name: str) -> None:
        await self._session.execute(
            update(UserModel)
            .where(UserModel.id == user_id)
            .values(display_name=display_name, updated_at=func.now())
        )

    async def list_participants(self) -> list[User]:
        stmt = (
            select(UserModel)
            .where(UserModel.role == Role.PARTICIPANT)
            .order_by(UserModel.created_at)
        )
        models = (await self._session.execute(stmt)).scalars().all()
        return [self._to_entity(m) for m in models]
