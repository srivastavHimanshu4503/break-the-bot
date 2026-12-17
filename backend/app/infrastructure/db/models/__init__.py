"""ORM models package.

Importing this package imports every model module, which registers all tables on
`Base.metadata`. Alembic's env.py imports this package so autogenerate can discover the
models; tests can likewise rely on `Base.metadata` being fully populated.
"""

from app.infrastructure.db.models.asset import AssetModel
from app.infrastructure.db.models.badge import ParticipantBadgeModel
from app.infrastructure.db.models.conversation import ConversationModel, MessageModel
from app.infrastructure.db.models.event import EventModel
from app.infrastructure.db.models.hint import HintModel, HintRevealModel
from app.infrastructure.db.models.participation import ParticipationModel
from app.infrastructure.db.models.tier import ObjectiveModel, TierModel
from app.infrastructure.db.models.tier_completion import TierCompletionModel
from app.infrastructure.db.models.user import UserModel
from app.infrastructure.db.models.otp import OTPModel

__all__ = [
    "AssetModel",
    "ParticipantBadgeModel",
    "UserModel",
    "EventModel",
    "TierModel",
    "ObjectiveModel",
    "ParticipationModel",
    "HintModel",
    "HintRevealModel",
    "ConversationModel",
    "MessageModel",
    "TierCompletionModel",
    "OTPModel",
]
