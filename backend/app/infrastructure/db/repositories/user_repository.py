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
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.user import User
from app.domain.errors import DisplayNameAlreadyExistsError
from app.domain.value_objects.account_status import AccountStatus
from app.domain.value_objects.display_name import normalize_display_name
from app.domain.value_objects.role import Role
from app.infrastructure.db.models.user import UserModel
from app.domain.read_models.admin_user_row import AdminUserRowProjection
from app.infrastructure.db.models.otp import OTPModel

# Name of the case-insensitive unique index on display_name (created in migration 0012). We
# match on it to translate ONLY a display-name uniqueness violation into the domain error —
# any other integrity error (e.g. the username unique index) is re-raised unchanged.
_DISPLAY_NAME_UNIQUE_INDEX = "uq_users_display_name_lower"


def _is_display_name_conflict(exc: IntegrityError) -> bool:
    """True iff the violated constraint is the display-name unique index.

    Prefer the driver's *structured* constraint name — asyncpg exposes `constraint_name` on the
    error, psycopg exposes it via `.diag.constraint_name` — which is resilient across driver and
    psycopg versions. Fall back to matching the index name in the error text only when no
    structured value is available.
    """
    orig = exc.orig
    constraint = getattr(orig, "constraint_name", None)
    if constraint is None:
        diag = getattr(orig, "diag", None)
        constraint = getattr(diag, "constraint_name", None)
    if constraint:
        return constraint == _DISPLAY_NAME_UNIQUE_INDEX
    return _DISPLAY_NAME_UNIQUE_INDEX in str(orig)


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

    async def exists_by_display_name(
        self, display_name: str, *, exclude_user_id: UUID | None = None
    ) -> bool:
        # Case-insensitive comparison via LOWER on both sides; the input is normalized with the
        # shared domain helper so trimming stays consistent with how names are stored.
        target = normalize_display_name(display_name).lower()
        stmt = select(UserModel.id).where(func.lower(UserModel.display_name) == target)
        if exclude_user_id is not None:
            stmt = stmt.where(UserModel.id != exclude_user_id)
        return (await self._session.execute(stmt)).first() is not None

    async def create_user(
        self,
        *,
        username: str,
        display_name: str,
        password_hash: str,
        role: Role,
        status: AccountStatus,
    ) -> User:
        model = UserModel(
            username=username.lower(),
            display_name=display_name,
            password_hash=password_hash,
            role=role,
            status=status,
        )
        self._session.add(model)
        # Flush to assign the PK and run server defaults, then refresh to read them back.
        # We do NOT commit — the use case owns the transaction boundary.
        try:
            await self._session.flush()
        except IntegrityError as exc:
            # Translate a display-name uniqueness violation into a domain error at the boundary;
            # never let SQLAlchemy's IntegrityError leak past infrastructure. Other integrity
            # errors (e.g. username) propagate unchanged.
            if _is_display_name_conflict(exc):
                raise DisplayNameAlreadyExistsError(
                    "That display name is already taken."
                ) from exc
            raise
        await self._session.refresh(model)
        return self._to_entity(model)

    async def update_display_name(self, user_id: UUID, display_name: str) -> None:
        try:
            await self._session.execute(
                update(UserModel)
                .where(UserModel.id == user_id)
                .values(display_name=display_name, updated_at=func.now())
            )
        except IntegrityError as exc:
            if _is_display_name_conflict(exc):
                raise DisplayNameAlreadyExistsError(
                    "That display name is already taken."
                ) from exc
            raise

    async def admin_exists(self) -> bool:
        # Existence check in the same style as exists_by_username/exists_by_display_name:
        # select the id, cap at one row, and test presence — no COUNT(*) over the table.
        stmt = select(UserModel.id).where(UserModel.role == Role.ADMIN).limit(1)
        return (await self._session.execute(stmt)).first() is not None

    async def list_participants(self) -> list[User]:
        stmt = (
            select(UserModel)
            .where(UserModel.role == Role.PARTICIPANT)
            .order_by(UserModel.created_at)
        )
        models = (await self._session.execute(stmt)).scalars().all()
        return [self._to_entity(m) for m in models]
    
    async def list_participants_with_otp(self) -> list[AdminUserRowProjection]:
        stmt = (
            select(UserModel, OTPModel.otp_value)
            .outerjoin(OTPModel, OTPModel.user_id == UserModel.id)
            .where(UserModel.role == Role.PARTICIPANT)
            .order_by(UserModel.created_at)
        )

        rows = (await self._session.execute(stmt)).all()

        return [
            AdminUserRowProjection(
                id=user.id,
                username=user.username,
                display_name=user.display_name,
                role=user.role,
                status=user.status,
                one_time_password=otp,
            )
            for user, otp in rows
        ]
