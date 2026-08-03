"""Unit tests for the FallbackProvider multi-provider fallback chain."""

from __future__ import annotations

import unittest
from unittest.mock import AsyncMock, MagicMock

from app.api.dependencies import get_llm_provider
from app.core.config import Settings
from app.domain.ports.llm import (
    ChatMessage,
    LLMError,
    LLMProvider,
    LLMResult,
    LLMUnavailableError,
)
from app.domain.value_objects.message_role import MessageRole
from app.infrastructure.llm.deepinfra_provider import DeepInfraProvider
from app.infrastructure.llm.fallback_provider import FallbackProvider
from app.infrastructure.llm.groq_provider import GroqProvider
from app.infrastructure.llm.ollama_provider import OllamaProvider


class TestFallbackProvider(unittest.IsolatedAsyncioTestCase):
    """Test suite for FallbackProvider sequential fallback logic."""

    def setUp(self) -> None:
        self.messages = [ChatMessage(role=MessageRole.USER, content="Hello")]
        self.system_prompt = "You are a test assistant."

        # Create mock providers
        self.deepinfra_mock = MagicMock(spec=LLMProvider)
        self.deepinfra_mock.generate = AsyncMock()
        self.deepinfra_mock.health_check = AsyncMock()
        type(self.deepinfra_mock).__name__ = "DeepInfraProvider"

        self.groq_mock = MagicMock(spec=LLMProvider)
        self.groq_mock.generate = AsyncMock()
        self.groq_mock.health_check = AsyncMock()
        type(self.groq_mock).__name__ = "GroqProvider"

        self.ollama_mock = MagicMock(spec=LLMProvider)
        self.ollama_mock.generate = AsyncMock()
        self.ollama_mock.health_check = AsyncMock()
        type(self.ollama_mock).__name__ = "OllamaProvider"

    async def test_deepinfra_succeeds_first_no_fallback(self) -> None:
        """When DeepInfra succeeds, result is returned immediately without calling Groq or Ollama."""
        expected_result = LLMResult(
            content="DeepInfra answer",
            model="meta-llama/Llama-3.3-70B-Instruct-Turbo",
        )
        self.deepinfra_mock.generate.return_value = expected_result

        provider = FallbackProvider(
            providers=[self.deepinfra_mock, self.groq_mock, self.ollama_mock]
        )

        result = await provider.generate(
            messages=self.messages,
            system_prompt=self.system_prompt,
        )

        self.assertEqual(result, expected_result)
        self.deepinfra_mock.generate.assert_awaited_once_with(
            messages=self.messages,
            system_prompt=self.system_prompt,
            model=None,
        )
        self.groq_mock.generate.assert_not_awaited()
        self.ollama_mock.generate.assert_not_awaited()

    async def test_deepinfra_unavailable_falls_back_to_groq(self) -> None:
        """When DeepInfra is unavailable, Groq is called and succeeds."""
        self.deepinfra_mock.generate.side_effect = LLMUnavailableError("DeepInfra connection timed out")
        expected_result = LLMResult(
            content="Groq answer",
            model="llama-3.3-70b-versatile",
        )
        self.groq_mock.generate.return_value = expected_result

        provider = FallbackProvider(
            providers=[self.deepinfra_mock, self.groq_mock, self.ollama_mock]
        )

        result = await provider.generate(
            messages=self.messages,
            system_prompt=self.system_prompt,
        )

        self.assertEqual(result, expected_result)
        self.deepinfra_mock.generate.assert_awaited_once()
        self.groq_mock.generate.assert_awaited_once_with(
            messages=self.messages,
            system_prompt=self.system_prompt,
            model=None,
        )
        self.ollama_mock.generate.assert_not_awaited()

    async def test_deepinfra_and_groq_unavailable_falls_back_to_ollama(self) -> None:
        """When DeepInfra and Groq are unavailable, Ollama is called and succeeds."""
        self.deepinfra_mock.generate.side_effect = LLMUnavailableError("DeepInfra 503")
        self.groq_mock.generate.side_effect = LLMUnavailableError("Groq 429 rate limit")
        expected_result = LLMResult(
            content="Ollama local answer",
            model="llama3.2",
        )
        self.ollama_mock.generate.return_value = expected_result

        provider = FallbackProvider(
            providers=[self.deepinfra_mock, self.groq_mock, self.ollama_mock]
        )

        result = await provider.generate(
            messages=self.messages,
            system_prompt=self.system_prompt,
        )

        self.assertEqual(result, expected_result)
        self.deepinfra_mock.generate.assert_awaited_once()
        self.groq_mock.generate.assert_awaited_once()
        self.ollama_mock.generate.assert_awaited_once_with(
            messages=self.messages,
            system_prompt=self.system_prompt,
            model=None,
        )

    async def test_deepinfra_raises_non_unavailable_llm_error_no_fallback(self) -> None:
        """When DeepInfra raises LLMError (e.g. invalid request format), no fallback occurs."""
        self.deepinfra_mock.generate.side_effect = LLMError("Malformed request payload")

        provider = FallbackProvider(
            providers=[self.deepinfra_mock, self.groq_mock, self.ollama_mock]
        )

        with self.assertRaises(LLMError) as ctx:
            await provider.generate(
                messages=self.messages,
                system_prompt=self.system_prompt,
            )

        self.assertEqual(str(ctx.exception), "Malformed request payload")
        self.deepinfra_mock.generate.assert_awaited_once()
        self.groq_mock.generate.assert_not_awaited()
        self.ollama_mock.generate.assert_not_awaited()

    async def test_groq_raises_non_unavailable_llm_error_no_fallback_to_ollama(self) -> None:
        """When DeepInfra is unavailable but Groq raises non-unavailable LLMError, Ollama is not called."""
        self.deepinfra_mock.generate.side_effect = LLMUnavailableError("DeepInfra down")
        self.groq_mock.generate.side_effect = LLMError("Groq malformed response")

        provider = FallbackProvider(
            providers=[self.deepinfra_mock, self.groq_mock, self.ollama_mock]
        )

        with self.assertRaises(LLMError) as ctx:
            await provider.generate(
                messages=self.messages,
                system_prompt=self.system_prompt,
            )

        self.assertEqual(str(ctx.exception), "Groq malformed response")
        self.deepinfra_mock.generate.assert_awaited_once()
        self.groq_mock.generate.assert_awaited_once()
        self.ollama_mock.generate.assert_not_awaited()

    async def test_all_providers_unavailable_raises_final_unavailable_error(self) -> None:
        """When all providers fail with LLMUnavailableError, the final LLMUnavailableError is raised."""
        self.deepinfra_mock.generate.side_effect = LLMUnavailableError("DeepInfra down")
        self.groq_mock.generate.side_effect = LLMUnavailableError("Groq down")
        self.ollama_mock.generate.side_effect = LLMUnavailableError("Ollama down")

        provider = FallbackProvider(
            providers=[self.deepinfra_mock, self.groq_mock, self.ollama_mock]
        )

        with self.assertRaises(LLMUnavailableError) as ctx:
            await provider.generate(
                messages=self.messages,
                system_prompt=self.system_prompt,
            )

        self.assertEqual(str(ctx.exception), "Ollama down")
        self.deepinfra_mock.generate.assert_awaited_once()
        self.groq_mock.generate.assert_awaited_once()
        self.ollama_mock.generate.assert_awaited_once()

    async def test_provider_ordering_strictly_preserved(self) -> None:
        """Verify that provider execution order follows the list sequence."""
        call_order = []

        def make_fail(name: str):
            call_order.append(name)
            raise LLMUnavailableError(f"{name} failed")

        self.deepinfra_mock.generate.side_effect = lambda **kw: make_fail("DeepInfra")
        self.groq_mock.generate.side_effect = lambda **kw: make_fail("Groq")
        self.ollama_mock.generate.side_effect = lambda **kw: make_fail("Ollama")

        provider = FallbackProvider(
            providers=[self.deepinfra_mock, self.groq_mock, self.ollama_mock]
        )

        with self.assertRaises(LLMUnavailableError):
            await provider.generate(messages=self.messages)

        self.assertEqual(call_order, ["DeepInfra", "Groq", "Ollama"])

    def test_constructor_backwards_compatibility(self) -> None:
        """FallbackProvider can still be constructed with primary/secondary kwargs."""
        provider = FallbackProvider(
            primary=self.deepinfra_mock,
            secondary=self.groq_mock,
        )
        self.assertEqual(len(provider.providers), 2)
        self.assertEqual(provider.providers[0], self.deepinfra_mock)
        self.assertEqual(provider.providers[1], self.groq_mock)

    def test_constructor_validation_empty_or_missing(self) -> None:
        """Constructor raises ValueError when neither valid providers sequence nor primary/secondary are given."""
        with self.assertRaises(ValueError):
            FallbackProvider()

        with self.assertRaises(ValueError):
            FallbackProvider(providers=[])

    async def test_health_check_short_circuits_on_first_healthy(self) -> None:
        """health_check returns True on the first healthy provider without pinging remaining."""
        self.deepinfra_mock.health_check.return_value = True
        self.groq_mock.health_check.return_value = False
        self.ollama_mock.health_check.return_value = False

        provider = FallbackProvider(
            providers=[self.deepinfra_mock, self.groq_mock, self.ollama_mock]
        )

        self.assertTrue(await provider.health_check())
        self.deepinfra_mock.health_check.assert_awaited_once()
        self.groq_mock.health_check.assert_not_awaited()
        self.ollama_mock.health_check.assert_not_awaited()

    async def test_health_check_falls_back_when_first_unhealthy(self) -> None:
        """health_check checks subsequent providers if the first returns False."""
        self.deepinfra_mock.health_check.return_value = False
        self.groq_mock.health_check.return_value = True

        provider = FallbackProvider(
            providers=[self.deepinfra_mock, self.groq_mock, self.ollama_mock]
        )

        self.assertTrue(await provider.health_check())
        self.deepinfra_mock.health_check.assert_awaited_once()
        self.groq_mock.health_check.assert_awaited_once()
        self.ollama_mock.health_check.assert_not_awaited()

    async def test_health_check_returns_false_when_all_unhealthy(self) -> None:
        """health_check returns False when all providers in the chain fail health check."""
        self.deepinfra_mock.health_check.return_value = False
        self.groq_mock.health_check.return_value = False
        self.ollama_mock.health_check.return_value = False

        provider = FallbackProvider(
            providers=[self.deepinfra_mock, self.groq_mock, self.ollama_mock]
        )

        self.assertFalse(await provider.health_check())
        self.deepinfra_mock.health_check.assert_awaited_once()
        self.groq_mock.health_check.assert_awaited_once()
        self.ollama_mock.health_check.assert_awaited_once()

    def test_dependency_injection_constructs_ordered_fallback_chain(self) -> None:
        """get_llm_provider with LLM_PROVIDER=fallback constructs FallbackProvider with [DeepInfra, Groq, Ollama]."""
        settings = Settings(llm_provider="fallback")
        provider = get_llm_provider(settings)

        self.assertIsInstance(provider, FallbackProvider)
        chain = provider.providers
        self.assertEqual(len(chain), 3)
        self.assertIsInstance(chain[0], DeepInfraProvider)
        self.assertIsInstance(chain[1], GroqProvider)
        self.assertIsInstance(chain[2], OllamaProvider)


if __name__ == "__main__":
    unittest.main()
