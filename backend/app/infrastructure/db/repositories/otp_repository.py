"""SQLAlchemy adapter for the OTPRepository port.

Stores the plaintext one-time password an admin hands out on event day, so the admin
dashboard can show it until the participant first signs in. `delete_for_user` removes it at
that first sign-in (see AuthenticateUser); only the password hash on the user row remains.
"""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.db.models.otp import OTPModel


class SQLAlchemyOTPRepository:

    def __init__(self, session: AsyncSession):
        self._session = session

    async def create_otp(
        self,
        *,
        user_id: UUID,
        username: str,
        otp_value: str,
    ) -> None:

        model = OTPModel(
            user_id=user_id,
            username=username,
            otp_value=otp_value,
        )

        self._session.add(model)

        await self._session.flush()

    async def delete_for_user(self, user_id: UUID) -> bool:
        result = await self._session.execute(
            delete(OTPModel).where(OTPModel.user_id == user_id)
        )
        return (result.rowcount or 0) > 0
