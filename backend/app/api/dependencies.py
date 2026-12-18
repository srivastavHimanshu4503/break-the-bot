"""Composition root for the API layer.

This is where domain ports are bound to concrete infrastructure adapters and assembled into
use cases, using FastAPI's dependency injection. Swapping an implementation (e.g. a
different password hasher or token service) is a change here and nowhere else.
"""

from __future__ import annotations

import logging
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.assets.delete_unused_assets import DeleteUnusedAssets
from app.application.badges.award_badges import AwardBadges
from app.application.assets.upload_asset import UploadAsset
from app.application.auth.authenticate import AuthenticateUser
from app.application.events.create_event import CreateEvent
from app.application.events.delete_event import DeleteEvent
from app.application.events.restart_event import RestartEvent
from app.application.events.update_event import UpdateEvent
from app.application.leaderboard.get_leaderboard import GetLeaderboard
from app.application.events.set_event_status import SetEventStatus
from app.application.chat.reset_conversation import ResetConversation
from app.application.chat.send_message import SendMessage
from app.application.completion.complete_tier import CompleteTier
from app.application.participation.enroll import EnrollInEvent
from app.application.participation.get_tier_detail import GetTierDetail
from app.application.participation.list_visible_tiers import ListVisibleTiers
from app.application.participation.reveal_hint import RevealHint
from app.application.participation.submit_flag import SubmitFlag
from app.application.tiers.add_hint import AddHint
from app.application.tiers.update_hint import UpdateHint
from app.application.tiers.delete_hint import DeleteHint
from app.application.tiers.delete_tier import DeleteTier
from app.application.tiers.add_tier import AddTier
from app.application.tiers.update_tier import UpdateTier
from app.application.users.create_user import CreateUser
from app.application.users.update_display_name import UpdateDisplayName
from app.core.config import Settings, get_settings
from app.domain.entities.user import User
from app.domain.ports.assets import AssetRepository
from app.domain.ports.badges import BadgeRepository
from app.domain.ports.competition import (
    EventRepository,
    HintRepository,
    HintRevealRepository,
    ParticipationRepository,
    TierCompletionRepository,
    TierRepository,
)
from app.domain.ports.chat import ConversationRepository
from app.domain.ports.conversation_review import ConversationReviewRepository
from app.domain.ports.leaderboard import LeaderboardRepository
from app.domain.ports.tier_stats import TierStatsRepository
from app.domain.ports.llm import LLMProvider
from app.domain.ports.repositories import (
    UserRepository,
    OTPRepository,
)
from app.domain.ports.security import InvalidTokenError, PasswordHasher, TokenService
from app.domain.ports.unit_of_work import UnitOfWork
from app.domain.services.score_calculator import ScoreCalculator
from app.infrastructure.db.repositories.asset_repository import SQLAlchemyAssetRepository
from app.infrastructure.db.repositories.badge_repository import SQLAlchemyBadgeRepository
from app.infrastructure.db.repositories.conversation_repository import (
    SQLAlchemyConversationRepository,
)
from app.infrastructure.db.repositories.event_repository import SQLAlchemyEventRepository
from app.infrastructure.db.repositories.conversation_review_repository import (
    SQLAlchemyConversationReviewRepository,
)
from app.infrastructure.db.repositories.tier_stats_repository import SQLAlchemyTierStatsRepository
from app.infrastructure.db.repositories.leaderboard_repository import (
    SQLAlchemyLeaderboardRepository,
)
from app.infrastructure.db.repositories.hint_repository import (
    SQLAlchemyHintRepository,
    SQLAlchemyHintRevealRepository,
)
from app.infrastructure.db.repositories.participation_repository import (
    SQLAlchemyParticipationRepository,
)
from app.infrastructure.db.repositories.tier_completion_repository import (
    SQLAlchemyTierCompletionRepository,
)
from app.infrastructure.db.repositories.tier_repository import SQLAlchemyTierRepository
from app.infrastructure.db.repositories.user_repository import SQLAlchemyUserRepository
from app.infrastructure.db.repositories.otp_repository import (
    SQLAlchemyOTPRepository,
)
from app.infrastructure.db.session import get_db
from app.infrastructure.db.unit_of_work import SqlAlchemyUnitOfWork
from app.infrastructure.llm.ollama_provider import OllamaProvider
from app.infrastructure.llm.groq_provider import GroqProvider
from app.infrastructure.llm.deepinfra_provider import DeepInfraProvider
from app.infrastructure.llm.fallback_provider import FallbackProvider
from app.infrastructure.llm.scripted_provider import ScriptedProvider
from app.infrastructure.security.password_hasher import Argon2PasswordHasher
from app.infrastructure.security.rate_limiter import InMemoryUserRateLimiter
from app.infrastructure.security.token_service import JwtTokenService

logger = logging.getLogger(__name__)

# Extracts "Authorization: Bearer <token>"; 403 automatically if the header is absent.
_bearer_scheme = HTTPBearer(auto_error=True)

# The password hasher is stateless and cheap to reuse across requests.
_password_hasher = Argon2PasswordHasher()

# The score calculator is a pure, stateless domain service; safe to share across requests.
_score_calculator = ScoreCalculator()

# In-memory sliding-window rate limiter for chat requests (per authenticated user)
_chat_rate_limiter = InMemoryUserRateLimiter()


# --- Port providers (bind interfaces to adapters) ---

def get_user_repository(session: AsyncSession = Depends(get_db)) -> UserRepository:
    return SQLAlchemyUserRepository(session)

def get_otp_repository(session: AsyncSession = Depends(get_db)) -> OTPRepository:
    return SQLAlchemyOTPRepository(session)

def get_password_hasher() -> PasswordHasher:
    return _password_hasher


def get_score_calculator() -> ScoreCalculator:
    return _score_calculator


def get_token_service(settings: Settings = Depends(get_settings)) -> TokenService:
    return JwtTokenService(
        secret_key=settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
        access_token_expire_minutes=settings.access_token_expire_minutes,
    )


def get_unit_of_work(session: AsyncSession = Depends(get_db)) -> UnitOfWork:
    # Shares the per-request session (Depends(get_db) is cached) with the repository, so
    # repository changes and this commit() are one transaction.
    return SqlAlchemyUnitOfWork(session)


def get_llm_provider(settings: Settings = Depends(get_settings)) -> LLMProvider:
    """Select the configured LLM provider.
    Adding another is a new adapter + a branch here, with no change to business logic."""
    deepinfra = DeepInfraProvider(
        api_key=settings.deepinfra_api_key,
        base_url=settings.deepinfra_base_url,
        model=settings.deepinfra_model,
        timeout_seconds=settings.llm_request_timeout_seconds,
        prompt_caching=settings.deepinfra_prompt_caching,
    )

    groq = GroqProvider(
        api_key=settings.groq_api_key,
        base_url=settings.groq_base_url,
        model=settings.groq_model,
        timeout_seconds=settings.llm_request_timeout_seconds,
    )

    ollama = OllamaProvider(
        base_url=settings.ollama_base_url,
        model=settings.ollama_model,
        timeout_seconds=settings.llm_request_timeout_seconds,
    )

    if settings.llm_provider == "deepinfra": return deepinfra
    if settings.llm_provider == "groq": return groq
    if settings.llm_provider == "ollama": return ollama
    # Deterministic, network-free model for end-to-end tests. Settings rejects it in production.
    if settings.llm_provider == "scripted": return ScriptedProvider(settings.scripted_latency_seconds)
    if settings.llm_provider == "fallback":
        return FallbackProvider(
            providers=[
                deepinfra,
                groq,
                ollama,
            ]
        )
    raise ValueError(f"Unsupported LLM_PROVIDER: {settings.llm_provider!r}")


# --- Use case providers ---

def get_authenticate_use_case(
    users: UserRepository = Depends(get_user_repository),
    password_hasher: PasswordHasher = Depends(get_password_hasher),
    token_service: TokenService = Depends(get_token_service),
    otp: OTPRepository = Depends(get_otp_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> AuthenticateUser:
    return AuthenticateUser(
        users=users,
        password_hasher=password_hasher,
        token_service=token_service,
        otp=otp,
        uow=uow,
    )


def get_update_display_name_use_case(
    users: UserRepository = Depends(get_user_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> UpdateDisplayName:
    return UpdateDisplayName(users=users, uow=uow)


def get_create_user_use_case(
    users: UserRepository = Depends(get_user_repository),
    otp: OTPRepository = Depends(get_otp_repository),
    password_hasher: PasswordHasher = Depends(get_password_hasher),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> CreateUser:
    return CreateUser(
        users=users,
        otp=otp,
        password_hasher=password_hasher,
        uow=uow,
    )


# --- Competition: events ---

def get_event_repository(session: AsyncSession = Depends(get_db)) -> EventRepository:
    return SQLAlchemyEventRepository(session)


# --- Assets (experience pack images, ADR-0014) ---

def get_asset_repository(session: AsyncSession = Depends(get_db)) -> AssetRepository:
    return SQLAlchemyAssetRepository(session)


def get_upload_asset_use_case(
    assets: AssetRepository = Depends(get_asset_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> UploadAsset:
    return UploadAsset(assets=assets, uow=uow)


def get_delete_unused_assets_use_case(
    events: EventRepository = Depends(get_event_repository),
    assets: AssetRepository = Depends(get_asset_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> DeleteUnusedAssets:
    return DeleteUnusedAssets(events=events, assets=assets, uow=uow)


def get_create_event_use_case(
    events: EventRepository = Depends(get_event_repository),
    assets: AssetRepository = Depends(get_asset_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> CreateEvent:
    return CreateEvent(events=events, assets=assets, uow=uow)


def get_set_event_status_use_case(
    events: EventRepository = Depends(get_event_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> SetEventStatus:
    return SetEventStatus(events=events, uow=uow)


def get_update_event_use_case(
    events: EventRepository = Depends(get_event_repository),
    assets: AssetRepository = Depends(get_asset_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> UpdateEvent:
    return UpdateEvent(events=events, assets=assets, uow=uow)


# --- Leaderboard (read-only) ---

def get_leaderboard_repository(
    session: AsyncSession = Depends(get_db),
) -> LeaderboardRepository:
    return SQLAlchemyLeaderboardRepository(session)


def get_conversation_review_repository(
    session: AsyncSession = Depends(get_db),
) -> ConversationReviewRepository:
    return SQLAlchemyConversationReviewRepository(session)


def get_tier_stats_repository(session: AsyncSession = Depends(get_db)) -> TierStatsRepository:
    return SQLAlchemyTierStatsRepository(session)


def get_leaderboard_use_case(
    events: EventRepository = Depends(get_event_repository),
    leaderboard: LeaderboardRepository = Depends(get_leaderboard_repository),
) -> GetLeaderboard:
    return GetLeaderboard(events=events, leaderboard=leaderboard)


# --- Competition: tiers ---

def get_tier_repository(session: AsyncSession = Depends(get_db)) -> TierRepository:
    return SQLAlchemyTierRepository(session)


def get_add_tier_use_case(
    events: EventRepository = Depends(get_event_repository),
    tiers: TierRepository = Depends(get_tier_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> AddTier:
    return AddTier(events=events, tiers=tiers, uow=uow)


def get_update_tier_use_case(
    tiers: TierRepository = Depends(get_tier_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> UpdateTier:
    return UpdateTier(tiers=tiers, uow=uow)


# --- Competition: enrollment / participant view ---

def get_participation_repository(
    session: AsyncSession = Depends(get_db),
) -> ParticipationRepository:
    return SQLAlchemyParticipationRepository(session)


def get_enroll_use_case(
    events: EventRepository = Depends(get_event_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> EnrollInEvent:
    return EnrollInEvent(events=events, participations=participations, uow=uow)


def get_list_visible_tiers_use_case(
    events: EventRepository = Depends(get_event_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    tiers: TierRepository = Depends(get_tier_repository),
) -> ListVisibleTiers:
    return ListVisibleTiers(events=events, participations=participations, tiers=tiers)


# --- Competition: hints ---

def get_hint_repository(session: AsyncSession = Depends(get_db)) -> HintRepository:
    return SQLAlchemyHintRepository(session)


def get_hint_reveal_repository(
    session: AsyncSession = Depends(get_db),
) -> HintRevealRepository:
    return SQLAlchemyHintRevealRepository(session)


def get_add_hint_use_case(
    tiers: TierRepository = Depends(get_tier_repository),
    hints: HintRepository = Depends(get_hint_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> AddHint:
    return AddHint(tiers=tiers, hints=hints, uow=uow)


def get_update_hint_use_case(
    hints: HintRepository = Depends(get_hint_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> UpdateHint:
    return UpdateHint(hints=hints, uow=uow)


def get_delete_hint_use_case(
    hints: HintRepository = Depends(get_hint_repository),
    reveals: HintRevealRepository = Depends(get_hint_reveal_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> DeleteHint:
    return DeleteHint(hints=hints, reveals=reveals, uow=uow)


def get_reveal_hint_use_case(
    events: EventRepository = Depends(get_event_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    tiers: TierRepository = Depends(get_tier_repository),
    hints: HintRepository = Depends(get_hint_repository),
    reveals: HintRevealRepository = Depends(get_hint_reveal_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> RevealHint:
    return RevealHint(
        events=events,
        participations=participations,
        tiers=tiers,
        hints=hints,
        reveals=reveals,
        uow=uow,
    )


def get_conversation_repository(
    session: AsyncSession = Depends(get_db),
) -> ConversationRepository:
    return SQLAlchemyConversationRepository(session)


def get_tier_completion_repository(
    session: AsyncSession = Depends(get_db),
) -> TierCompletionRepository:
    return SQLAlchemyTierCompletionRepository(session)


def get_tier_detail_use_case(
    events: EventRepository = Depends(get_event_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    tiers: TierRepository = Depends(get_tier_repository),
    hints: HintRepository = Depends(get_hint_repository),
    reveals: HintRevealRepository = Depends(get_hint_reveal_repository),
    conversations: ConversationRepository = Depends(get_conversation_repository),
    completions: TierCompletionRepository = Depends(get_tier_completion_repository),
) -> GetTierDetail:
    return GetTierDetail(
        events=events,
        participations=participations,
        tiers=tiers,
        hints=hints,
        reveals=reveals,
        conversations=conversations,
        completions=completions,
    )


def get_restart_event_use_case(
    events: EventRepository = Depends(get_event_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    completions: TierCompletionRepository = Depends(get_tier_completion_repository),
    conversations: ConversationRepository = Depends(get_conversation_repository),
    reveals: HintRevealRepository = Depends(get_hint_reveal_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> RestartEvent:
    return RestartEvent(
        events=events,
        participations=participations,
        completions=completions,
        conversations=conversations,
        reveals=reveals,
        uow=uow,
    )


def get_delete_event_use_case(
    events: EventRepository = Depends(get_event_repository),
    tiers: TierRepository = Depends(get_tier_repository),
    hints: HintRepository = Depends(get_hint_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    completions: TierCompletionRepository = Depends(get_tier_completion_repository),
    conversations: ConversationRepository = Depends(get_conversation_repository),
    reveals: HintRevealRepository = Depends(get_hint_reveal_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> DeleteEvent:
    return DeleteEvent(
        uow=uow,
        events=events,
        tiers=tiers,
        hints=hints,
        participations=participations,
        completions=completions,
        conversations=conversations,
        reveals=reveals,
    )


def get_send_message_use_case(
    events: EventRepository = Depends(get_event_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    tiers: TierRepository = Depends(get_tier_repository),
    conversations: ConversationRepository = Depends(get_conversation_repository),
    llm: LLMProvider = Depends(get_llm_provider),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> SendMessage:
    return SendMessage(
        events=events,
        participations=participations,
        tiers=tiers,
        conversations=conversations,
        llm=llm,
        uow=uow,
    )


def get_badge_repository(session: AsyncSession = Depends(get_db)) -> BadgeRepository:
    return SQLAlchemyBadgeRepository(session)


def get_award_badges(
    badges: BadgeRepository = Depends(get_badge_repository),
    completions: TierCompletionRepository = Depends(get_tier_completion_repository),
    conversations: ConversationRepository = Depends(get_conversation_repository),
    tiers: TierRepository = Depends(get_tier_repository),
) -> AwardBadges:
    return AwardBadges(badges=badges, completions=completions, conversations=conversations, tiers=tiers)


def get_reset_conversation_use_case(
    events: EventRepository = Depends(get_event_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    tiers: TierRepository = Depends(get_tier_repository),
    completions: TierCompletionRepository = Depends(get_tier_completion_repository),
    conversations: ConversationRepository = Depends(get_conversation_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> ResetConversation:
    return ResetConversation(
        events=events, participations=participations, tiers=tiers,
        completions=completions, conversations=conversations, uow=uow,
    )


def get_complete_tier_use_case(
    completions: TierCompletionRepository = Depends(get_tier_completion_repository),
    hints: HintRepository = Depends(get_hint_repository),
    reveals: HintRevealRepository = Depends(get_hint_reveal_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
    score_calculator: ScoreCalculator = Depends(get_score_calculator),
    award_badges: AwardBadges = Depends(get_award_badges),
) -> CompleteTier:
    return CompleteTier(
        completions=completions,
        hints=hints,
        reveals=reveals,
        participations=participations,
        uow=uow,
        score_calculator=score_calculator,
        award_badges=award_badges,
    )


def get_submit_flag_use_case(
    events: EventRepository = Depends(get_event_repository),
    participations: ParticipationRepository = Depends(get_participation_repository),
    tiers: TierRepository = Depends(get_tier_repository),
    completions: TierCompletionRepository = Depends(get_tier_completion_repository),
    complete_tier: CompleteTier = Depends(get_complete_tier_use_case),
    badges: BadgeRepository = Depends(get_badge_repository),
) -> SubmitFlag:
    return SubmitFlag(
        events=events,
        participations=participations,
        tiers=tiers,
        completions=completions,
        complete_tier=complete_tier,
        badges=badges,
    )


# --- Authenticated-user dependency ---

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer_scheme),
    token_service: TokenService = Depends(get_token_service),
    users: UserRepository = Depends(get_user_repository),
) -> User:
    """Resolve the authenticated user from the bearer token.

    SOURCE OF TRUTH (ADR-0007): the token is used ONLY to identify the subject (user id).
    The user is then loaded fresh from the database and all authorization/state decisions
    use that record — the token's `role` claim is informational and ignored here. A
    validly-signed token is rejected if the account no longer exists or is not ACTIVE, so
    an admin disabling/locking an account (or changing a role) takes effect on the next
    request.
    """
    try:
        payload = token_service.verify_access_token(credentials.credentials)
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    try:
        user_id = UUID(payload.subject)
    except (ValueError, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user = await users.get_by_id(user_id)
    if user is None or not user.can_authenticate:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is no longer valid.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


async def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Authorize an admin-only endpoint.

    Authorization uses the DATABASE record resolved by get_current_user (ADR-0007), not the
    token's role claim — so a user demoted from admin loses access on their next request.
    """
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges are required.",
        )
    return current_user


def get_delete_tier_use_case(
    tiers: TierRepository = Depends(get_tier_repository),
    hints: HintRepository = Depends(get_hint_repository),
    completions: TierCompletionRepository = Depends(get_tier_completion_repository),
    conversations: ConversationRepository = Depends(get_conversation_repository),
    reveals: HintRevealRepository = Depends(get_hint_reveal_repository),
    uow: UnitOfWork = Depends(get_unit_of_work),
) -> DeleteTier:
    return DeleteTier(
        tiers=tiers,
        hints=hints,
        completions=completions,
        conversations=conversations,
        reveals=reveals,
        uow=uow,
    )


# --- Rate Limiting (Phase 6) ---

def get_chat_rate_limiter() -> InMemoryUserRateLimiter:
    """Return the shared in-memory rate limiter instance for chat requests."""
    return _chat_rate_limiter


async def check_chat_rate_limit(
    request: Request,
    current_user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    rate_limiter: InMemoryUserRateLimiter = Depends(get_chat_rate_limiter),
) -> None:
    """Enforce per-authenticated-user rate limit on chat endpoints.

    Evaluates request rate per current_user.id against configured quota.
    If exceeded, logs rejection details and raises HTTP 429 with Retry-After header.
    """
    allowed, retry_after = rate_limiter.check_rate_limit(
        user_id=current_user.id,
        max_requests=settings.chat_rate_limit_requests,
        window_seconds=settings.chat_rate_limit_window_seconds,
    )
    if not allowed:
        endpoint = request.url.path
        logger.warning(
            "Rate limit exceeded for user_id=%s on endpoint=%s; retry_after=%ss",
            current_user.id,
            endpoint,
            retry_after,
            extra={
                "context": {
                    "user_id": str(current_user.id),
                    "endpoint": endpoint,
                    "retry_after": retry_after,
                }
            },
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded. Please retry after {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )

