from __future__ import annotations
from uuid import UUID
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

