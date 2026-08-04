"""Comprehensive test suite for Backend User Rate Limiting (Phase 6).

Verifies:
1. Three successful chat requests within configured window (e.g. 60s).
2. Fourth chat request returns HTTP 429 Too Many Requests.
3. 'Retry-After' header is present and accurately calculated.
4. Response body matches expected format: {"detail": "Rate limit exceeded. Please retry after Xs."}.
5. Independent rate limits per authenticated user (current_user.id).
6. Non-chat endpoints remain unrestricted even when chat rate limit is exceeded.
7. Rate limit window slides and resets after elapsed time.
8. Rejection logs capture user_id, endpoint, and remaining retry_after.
"""

from __future__ import annotations

import logging
import unittest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import UUID, uuid4

from fastapi import FastAPI, status
from fastapi.testclient import TestClient

from app.api.dependencies import (
    check_chat_rate_limit,
    get_chat_rate_limiter,
    get_current_user,
    get_list_visible_tiers_use_case,
    get_send_message_use_case,
    get_settings,
    get_submit_flag_use_case,
)
from app.api.v1.tiers import router as tiers_router
from app.application.chat.send_message import SendMessage, SendMessageResult
from app.application.participation.list_visible_tiers import ListVisibleTiers
from app.application.participation.submit_flag import SubmitFlag, SubmitFlagResult
from app.core.config import Settings
from app.domain.entities.user import User
from app.domain.value_objects.account_status import AccountStatus
from app.domain.value_objects.role import Role
from app.infrastructure.security.rate_limiter import InMemoryUserRateLimiter


def make_test_user(user_id: UUID | None = None, username: str = "player") -> User:
    return User(
        id=user_id or uuid4(),
        username=username,
        display_name="Operative",
        password_hash="hash",
        role=Role.PARTICIPANT,
        status=AccountStatus.ACTIVE,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )


class TestInMemoryUserRateLimiterUnit(unittest.TestCase):
    """Unit tests for the InMemoryUserRateLimiter sliding window implementation."""

    def setUp(self) -> None:
        self.limiter = InMemoryUserRateLimiter()
        self.user_id = uuid4()

    def test_allows_up_to_max_requests(self) -> None:
        """User can make up to max_requests within the window."""
        t0 = 1000.0
        # 3 allowed requests
        for i in range(3):
            allowed, retry_after = self.limiter.check_rate_limit(
                user_id=self.user_id,
                max_requests=3,
                window_seconds=60,
                now=t0 + i,
            )
            self.assertTrue(allowed, f"Request {i+1} should be allowed")
            self.assertEqual(retry_after, 0)

        # 4th request rejected
        allowed, retry_after = self.limiter.check_rate_limit(
            user_id=self.user_id,
            max_requests=3,
            window_seconds=60,
            now=t0 + 10,
        )
        self.assertFalse(allowed, "4th request within window must be rejected")
        # Oldest was at t0 (1000.0), expires at 1060.0. Current is 1010.0 -> retry_after = 50s
        self.assertEqual(retry_after, 50)

    def test_independent_limits_for_different_users(self) -> None:
        """User A exhausting quota does not affect User B."""
        user_a = uuid4()
        user_b = uuid4()
        t0 = 1000.0

        # User A makes 3 requests
        for _ in range(3):
            allowed, _ = self.limiter.check_rate_limit(user_a, 3, 60, now=t0)
            self.assertTrue(allowed)

        # User A is blocked
        allowed, _ = self.limiter.check_rate_limit(user_a, 3, 60, now=t0 + 1)
        self.assertFalse(allowed)

        # User B can still make 3 requests
        for i in range(3):
            allowed, _ = self.limiter.check_rate_limit(user_b, 3, 60, now=t0 + 2 + i)
            self.assertTrue(allowed, f"User B request {i+1} should be allowed")

    def test_window_sliding_and_reset(self) -> None:
        """Requests outside the window expire, freeing up quota."""
        t0 = 1000.0
        # Make 3 requests at t0, t0+10, t0+20
        self.limiter.check_rate_limit(self.user_id, 3, 60, now=t0)
        self.limiter.check_rate_limit(self.user_id, 3, 60, now=t0 + 10)
        self.limiter.check_rate_limit(self.user_id, 3, 60, now=t0 + 20)

        # At t0 + 30, blocked
        allowed, retry_after = self.limiter.check_rate_limit(self.user_id, 3, 60, now=t0 + 30)
        self.assertFalse(allowed)
        self.assertEqual(retry_after, 30)  # 1000 + 60 - 1030 = 30s

        # At t0 + 61 (past first request at 1000), oldest expired -> 1 slot open
        allowed, retry_after = self.limiter.check_rate_limit(self.user_id, 3, 60, now=t0 + 61)
        self.assertTrue(allowed)
        self.assertEqual(retry_after, 0)

        # Next request immediately blocked because window now contains t0+10, t0+20, t0+61
        allowed, retry_after = self.limiter.check_rate_limit(self.user_id, 3, 60, now=t0 + 62)
        self.assertFalse(allowed)
        self.assertEqual(retry_after, 8)  # 1010 + 60 - 1062 = 8s

    def test_reset(self) -> None:
        """reset() clears all state."""
        self.limiter.check_rate_limit(self.user_id, 1, 60, now=1000.0)
        allowed, _ = self.limiter.check_rate_limit(self.user_id, 1, 60, now=1001.0)
        self.assertFalse(allowed)

        self.limiter.reset()
        allowed, _ = self.limiter.check_rate_limit(self.user_id, 1, 60, now=1002.0)
        self.assertTrue(allowed)


class TestChatRateLimitingAPI(unittest.TestCase):
    """Integration tests for chat rate limiting via FastAPI endpoints."""

    def setUp(self) -> None:
        self.limiter = InMemoryUserRateLimiter()
        self.user_a = make_test_user(user_id=uuid4(), username="usera")
        self.user_b = make_test_user(user_id=uuid4(), username="userb")
        self.current_user = self.user_a

        # Mock send message use case
        self.mock_send_message = MagicMock(spec=SendMessage)
        self.mock_send_message.execute = AsyncMock(
            return_value=SendMessageResult(
                conversation_id=uuid4(),
                assistant_message="Hello operative",
                model="test-llm",
                created_at=datetime.now(timezone.utc),
            )
        )

        # Mock submit flag use case
        self.mock_submit_flag = MagicMock(spec=SubmitFlag)
        self.mock_submit_flag.execute = AsyncMock(
            return_value=SubmitFlagResult(
                correct=True,
                already_solved=False,
                awarded_points=100,
            )
        )

        # Mock list visible tiers use case
        self.mock_list_tiers = MagicMock(spec=ListVisibleTiers)
        self.mock_list_tiers.execute = AsyncMock(return_value=[])

        # Test settings: 3 requests per 60 seconds
        self.test_settings = Settings(
            chat_rate_limit_requests=3,
            chat_rate_limit_window_seconds=60,
        )

        # Create FastAPI test app
        self.app = FastAPI()
        self.app.include_router(tiers_router, prefix="/api/v1/tiers")

        # Wire dependency overrides
        self.app.dependency_overrides[get_settings] = lambda: self.test_settings
        self.app.dependency_overrides[get_chat_rate_limiter] = lambda: self.limiter
        self.app.dependency_overrides[get_current_user] = lambda: self.current_user
        self.app.dependency_overrides[get_send_message_use_case] = lambda: self.mock_send_message
        self.app.dependency_overrides[get_submit_flag_use_case] = lambda: self.mock_submit_flag
        self.app.dependency_overrides[get_list_visible_tiers_use_case] = lambda: self.mock_list_tiers

        self.client = TestClient(self.app)

    def tearDown(self) -> None:
        self.app.dependency_overrides.clear()
        self.limiter.reset()

    def test_three_chat_requests_succeed_and_fourth_returns_429(self) -> None:
        """3 chat requests succeed; 4th returns HTTP 429 with Retry-After and clear detail."""
        # 1st request
        r1 = self.client.post("/api/v1/tiers/1/chat", json={"message": "prompt 1"})
        self.assertEqual(r1.status_code, status.HTTP_200_OK)

        # 2nd request
        r2 = self.client.post("/api/v1/tiers/1/chat", json={"message": "prompt 2"})
        self.assertEqual(r2.status_code, status.HTTP_200_OK)

        # 3rd request
        r3 = self.client.post("/api/v1/tiers/1/chat", json={"message": "prompt 3"})
        self.assertEqual(r3.status_code, status.HTTP_200_OK)

        # 4th request -> 429 Too Many Requests
        r4 = self.client.post("/api/v1/tiers/1/chat", json={"message": "prompt 4"})
        self.assertEqual(r4.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        # Verify Retry-After header
        self.assertIn("retry-after", r4.headers)
        retry_after = int(r4.headers["retry-after"])
        self.assertGreaterEqual(retry_after, 1)
        self.assertLessEqual(retry_after, 60)

        # Verify response body structure
        body = r4.json()
        self.assertIn("detail", body)
        self.assertTrue(body["detail"].startswith("Rate limit exceeded. Please retry after "))
        self.assertTrue(body["detail"].endswith(" seconds."))

        # Verify use_case was only called 3 times (aborted before execution on 4th)
        self.assertEqual(self.mock_send_message.execute.call_count, 3)

    def test_independent_limits_per_authenticated_user(self) -> None:
        """User A hitting rate limit does not block User B."""
        # User A makes 3 requests
        self.current_user = self.user_a
        for i in range(3):
            resp = self.client.post("/api/v1/tiers/1/chat", json={"message": f"User A {i}"})
            self.assertEqual(resp.status_code, status.HTTP_200_OK)

        # User A 4th request is blocked
        resp_a_blocked = self.client.post("/api/v1/tiers/1/chat", json={"message": "User A 4"})
        self.assertEqual(resp_a_blocked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        # Switch to User B
        self.current_user = self.user_b

        # User B makes 3 requests successfully
        for i in range(3):
            resp_b = self.client.post("/api/v1/tiers/1/chat", json={"message": f"User B {i}"})
            self.assertEqual(resp_b.status_code, status.HTTP_200_OK)

        # User B 4th request is blocked
        resp_b_blocked = self.client.post("/api/v1/tiers/1/chat", json={"message": "User B 4"})
        self.assertEqual(resp_b_blocked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_non_chat_endpoints_remain_unrestricted(self) -> None:
        """Endpoints other than POST /tiers/{order}/chat are NOT rate limited."""
        self.current_user = self.user_a

        # Exhaust chat rate limit
        for _ in range(3):
            self.client.post("/api/v1/tiers/1/chat", json={"message": "exhaust quota"})
        resp_chat = self.client.post("/api/v1/tiers/1/chat", json={"message": "blocked chat"})
        self.assertEqual(resp_chat.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        # Submit flag remains unrestricted (even when chat is blocked)
        for _ in range(5):
            resp_flag = self.client.post(
                "/api/v1/tiers/1/submit",
                json={"flag": "FLAG{test}"},
            )
            self.assertEqual(resp_flag.status_code, status.HTTP_200_OK)

        # List tiers remains unrestricted
        for _ in range(5):
            resp_list = self.client.get("/api/v1/tiers")
            self.assertEqual(resp_list.status_code, status.HTTP_200_OK)

    def test_rejection_logs_user_id_and_endpoint(self) -> None:
        """Rate limit rejection emits a warning log with user_id, endpoint, and retry_after."""
        # Exhaust quota
        for _ in range(3):
            self.client.post("/api/v1/tiers/1/chat", json={"message": "msg"})

        with patch("app.api.dependencies.logger.warning") as mock_warn:
            resp = self.client.post("/api/v1/tiers/1/chat", json={"message": "blocked"})
            self.assertEqual(resp.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

            mock_warn.assert_called_once()
            args, kwargs = mock_warn.call_args
            self.assertIn("Rate limit exceeded", args[0])
            context = kwargs.get("extra", {}).get("context", {})
            self.assertEqual(context.get("user_id"), str(self.user_a.id))
            self.assertEqual(context.get("endpoint"), "/api/v1/tiers/1/chat")
            self.assertIsInstance(context.get("retry_after"), int)
