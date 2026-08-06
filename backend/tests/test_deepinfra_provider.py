"""Unit tests for DeepInfraProvider and dependency injection."""

from __future__ import annotations

import json
import unittest
import httpx

from app.api.dependencies import get_llm_provider
from app.core.config import Settings
from app.domain.ports.llm import (
    ChatMessage,
    LLMError,
    LLMResult,
    LLMUnavailableError,
)
from app.domain.value_objects.message_role import MessageRole
from app.infrastructure.llm.deepinfra_provider import DeepInfraProvider
from app.infrastructure.llm.groq_provider import GroqProvider
from app.infrastructure.llm.ollama_provider import OllamaProvider
from app.infrastructure.llm.fallback_provider import FallbackProvider


def _create_mock_transport(handler):
    return httpx.MockTransport(handler)


class TestDeepInfraProvider(unittest.IsolatedAsyncioTestCase):
    async def test_generate_success(self):
        def handler(request: httpx.Request) -> httpx.Response:
            self.assertEqual(request.url.path, "/v1/openai/chat/completions")
            self.assertEqual(request.headers["authorization"], "Bearer test-key")
            self.assertEqual(request.headers["content-type"], "application/json")
            body = json.loads(request.content.decode())
            self.assertEqual(body["model"], "meta-llama/Llama-3.3-70B-Instruct-Turbo")
            self.assertEqual(body["max_tokens"], 300)
            self.assertFalse(body["stream"])
            self.assertEqual(
                body["messages"],
                [
                    {"role": "system", "content": "You are a test assistant."},
                    {"role": "user", "content": "Hello!"},
                ],
            )
            return httpx.Response(
                status_code=200,
                json={
                    "id": "chatcmpl-123",
                    "object": "chat.completion",
                    "model": "meta-llama/Llama-3.3-70B-Instruct-Turbo",
                    "choices": [
                        {
                            "index": 0,
                            "message": {
                                "role": "assistant",
                                "content": "Hello there! How can I help?",
                            },
                            "finish_reason": "stop",
                        }
                    ],
                },
            )

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="meta-llama/Llama-3.3-70B-Instruct-Turbo",
            timeout_seconds=10.0,
            prompt_caching=True,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
            headers={
                "Authorization": f"Bearer {provider._api_key}",
                "Content-Type": "application/json",
            },
        )

        try:
            result = await provider.generate(
                messages=[ChatMessage(role=MessageRole.USER, content="Hello!")],
                system_prompt="You are a test assistant.",
            )

            self.assertIsInstance(result, LLMResult)
            self.assertEqual(result.content, "Hello there! How can I help?")
            self.assertEqual(result.model, "meta-llama/Llama-3.3-70B-Instruct-Turbo")
        finally:
            await provider.aclose()

    async def test_generate_with_prompt_caching_and_usage_metadata(self):
        def handler(request: httpx.Request) -> httpx.Response:
            body = json.loads(request.content.decode())
            self.assertEqual(body["model"], "meta-llama/Llama-3.3-70B-Instruct-Turbo")
            self.assertEqual(body["max_tokens"], 300)
            self.assertFalse(body["stream"])
            return httpx.Response(
                status_code=200,
                json={
                    "id": "chatcmpl-456",
                    "object": "chat.completion",
                    "model": "meta-llama/Llama-3.3-70B-Instruct-Turbo",
                    "choices": [
                        {
                            "index": 0,
                            "message": {
                                "role": "assistant",
                                "content": "Cached prompt response.",
                            },
                            "finish_reason": "stop",
                        }
                    ],
                    "usage": {
                        "prompt_tokens": 1000,
                        "completion_tokens": 20,
                        "total_tokens": 1020,
                        "prompt_tokens_details": {
                            "cached_tokens": 950,
                        },
                    },
                },
            )

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="meta-llama/Llama-3.3-70B-Instruct-Turbo",
            timeout_seconds=10.0,
            prompt_caching=True,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
            headers={"Authorization": f"Bearer {provider._api_key}"},
        )

        try:
            result = await provider.generate(
                messages=[ChatMessage(role=MessageRole.USER, content="Hello again!")],
                system_prompt="You are a cached assistant.",
            )
            self.assertEqual(result.content, "Cached prompt response.")
            self.assertEqual(result.model, "meta-llama/Llama-3.3-70B-Instruct-Turbo")
        finally:
            await provider.aclose()

    async def test_generate_prompt_caching_disabled_payload_parity(self):
        payload_captured = {}

        def handler(request: httpx.Request) -> httpx.Response:
            nonlocal payload_captured
            payload_captured = json.loads(request.content.decode())
            return httpx.Response(
                status_code=200,
                json={
                    "choices": [
                        {
                            "message": {
                                "role": "assistant",
                                "content": "Response when disabled",
                            }
                        }
                    ]
                },
            )

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="meta-llama/Llama-3.3-70B-Instruct-Turbo",
            timeout_seconds=10.0,
            prompt_caching=False,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
            headers={"Authorization": f"Bearer {provider._api_key}"},
        )

        try:
            result = await provider.generate(
                messages=[ChatMessage(role=MessageRole.USER, content="Test uncached")],
                system_prompt="Test system prompt",
            )
            self.assertEqual(result.content, "Response when disabled")
            # Verify payload schema is identical: model, messages, max_tokens, stream
            self.assertEqual(
                payload_captured,
                {
                    "model": "meta-llama/Llama-3.3-70B-Instruct-Turbo",
                    "messages": [
                        {"role": "system", "content": "Test system prompt"},
                        {"role": "user", "content": "Test uncached"},
                    ],
                    "max_tokens": 300,
                    "stream": False,
                },
            )
        finally:
            await provider.aclose()

    async def test_generate_malformed_usage_metadata_does_not_fail(self):
        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(
                status_code=200,
                json={
                    "choices": [
                        {
                            "message": {
                                "role": "assistant",
                                "content": "Response with weird usage",
                            }
                        }
                    ],
                    "usage": "not a dictionary",
                },
            )

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
            prompt_caching=True,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
        )

        try:
            result = await provider.generate(
                messages=[ChatMessage(role=MessageRole.USER, content="Hi")]
            )
            self.assertEqual(result.content, "Response with weird usage")
        finally:
            await provider.aclose()

    async def test_generate_multi_turn_conversation_history(self):
        def handler(request: httpx.Request) -> httpx.Response:
            body = json.loads(request.content.decode())
            self.assertEqual(
                body["messages"],
                [
                    {"role": "system", "content": "System instructions"},
                    {"role": "user", "content": "First user message"},
                    {"role": "assistant", "content": "First assistant response"},
                    {"role": "user", "content": "Second user message"},
                ],
            )
            return httpx.Response(
                status_code=200,
                json={
                    "choices": [
                        {
                            "message": {
                                "role": "assistant",
                                "content": "Second assistant response",
                            }
                        }
                    ]
                },
            )

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="meta-llama/Llama-3.3-70B-Instruct-Turbo",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
            headers={"Authorization": f"Bearer {provider._api_key}"},
        )

        try:
            result = await provider.generate(
                messages=[
                    ChatMessage(role=MessageRole.USER, content="First user message"),
                    ChatMessage(role=MessageRole.ASSISTANT, content="First assistant response"),
                    ChatMessage(role=MessageRole.USER, content="Second user message"),
                ],
                system_prompt="System instructions",
            )
            self.assertEqual(result.content, "Second assistant response")
        finally:
            await provider.aclose()

    async def test_generate_without_system_prompt(self):
        def handler(request: httpx.Request) -> httpx.Response:
            body = json.loads(request.content.decode())
            self.assertEqual(
                body["messages"],
                [{"role": "user", "content": "Only user message"}],
            )
            return httpx.Response(
                status_code=200,
                json={"choices": [{"message": {"role": "assistant", "content": "Ack"}}]},
            )

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="meta-llama/Llama-3.3-70B-Instruct-Turbo",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
            headers={"Authorization": f"Bearer {provider._api_key}"},
        )

        try:
            result = await provider.generate(
                messages=[ChatMessage(role=MessageRole.USER, content="Only user message")],
                system_prompt=None,
            )
            self.assertEqual(result.content, "Ack")
        finally:
            await provider.aclose()

    async def test_generate_with_model_override(self):
        def handler(request: httpx.Request) -> httpx.Response:
            body = json.loads(request.content.decode())
            self.assertEqual(body["model"], "custom-override-model")
            return httpx.Response(
                status_code=200,
                json={
                    "model": "custom-override-model",
                    "choices": [
                        {
                            "message": {
                                "role": "assistant",
                                "content": "Custom response",
                            }
                        }
                    ],
                },
            )

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
            headers={"Authorization": f"Bearer {provider._api_key}"},
        )

        try:
            result = await provider.generate(
                messages=[ChatMessage(role=MessageRole.USER, content="Hi")],
                model="custom-override-model",
            )
            self.assertEqual(result.content, "Custom response")
            self.assertEqual(result.model, "custom-override-model")
        finally:
            await provider.aclose()

    async def test_generate_network_error_raises_llm_unavailable(self):
        def handler(request: httpx.Request) -> httpx.Response:
            raise httpx.ConnectError("Connection refused", request=request)

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
        )

        try:
            with self.assertRaises(LLMUnavailableError):
                await provider.generate(
                    messages=[ChatMessage(role=MessageRole.USER, content="Hi")]
                )
        finally:
            await provider.aclose()

    async def test_generate_timeout_raises_llm_unavailable(self):
        def handler(request: httpx.Request) -> httpx.Response:
            raise httpx.TimeoutException("Read timed out", request=request)

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
        )

        try:
            with self.assertRaises(LLMUnavailableError):
                await provider.generate(
                    messages=[ChatMessage(role=MessageRole.USER, content="Hi")]
                )
        finally:
            await provider.aclose()

    async def test_generate_invalid_api_key_raises_llm_error(self):
        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(
                status_code=401,
                json={"error": {"message": "Invalid API key"}},
            )

        provider = DeepInfraProvider(
            api_key="invalid-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
        )

        try:
            with self.assertRaises(LLMError) as ctx:
                await provider.generate(
                    messages=[ChatMessage(role=MessageRole.USER, content="Hi")]
                )
            self.assertIn("401", str(ctx.exception))
        finally:
            await provider.aclose()

    async def test_generate_invalid_model_raises_llm_error(self):
        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(
                status_code=404,
                json={"error": {"message": "Model not found"}},
            )

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="non-existent-model",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
        )

        try:
            with self.assertRaises(LLMError) as ctx:
                await provider.generate(
                    messages=[ChatMessage(role=MessageRole.USER, content="Hi")]
                )
            self.assertIn("404", str(ctx.exception))
        finally:
            await provider.aclose()

    async def test_generate_malformed_response_raises_llm_error(self):
        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(status_code=200, text="not json")

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
        )

        try:
            with self.assertRaises(LLMError):
                await provider.generate(
                    messages=[ChatMessage(role=MessageRole.USER, content="Hi")]
                )
        finally:
            await provider.aclose()

    async def test_generate_empty_choices_raises_llm_error(self):
        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(status_code=200, json={"choices": []})

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
        )

        try:
            with self.assertRaises(LLMError) as ctx:
                await provider.generate(
                    messages=[ChatMessage(role=MessageRole.USER, content="Hi")]
                )
            self.assertIn("no choices", str(ctx.exception).lower())
        finally:
            await provider.aclose()

    async def test_generate_empty_message_dict_raises_llm_error(self):
        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(status_code=200, json={"choices": [{}]})

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
        )

        try:
            with self.assertRaises(LLMError) as ctx:
                await provider.generate(
                    messages=[ChatMessage(role=MessageRole.USER, content="Hi")]
                )
            self.assertIn("invalid response", str(ctx.exception).lower())
        finally:
            await provider.aclose()

    async def test_generate_none_content_raises_llm_error(self):
        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(
                status_code=200,
                json={"choices": [{"message": {"role": "assistant", "content": None}}]},
            )

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(handler),
            base_url=provider._base_url,
        )

        try:
            with self.assertRaises(LLMError) as ctx:
                await provider.generate(
                    messages=[ChatMessage(role=MessageRole.USER, content="Hi")]
                )
            self.assertIn("empty message", str(ctx.exception).lower())
        finally:
            await provider.aclose()

    async def test_health_check(self):
        def success_handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(status_code=200, json={"choices": [{"message": {"content": "ok"}}]})

        def failure_handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(status_code=500, text="server error")

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
        )

        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(success_handler),
            base_url=provider._base_url,
        )
        self.assertTrue(await provider.health_check())
        await provider.aclose()

        provider = DeepInfraProvider(
            api_key="test-key",
            base_url="https://api.deepinfra.com/v1/openai",
            model="default-model",
            timeout_seconds=10.0,
        )
        provider._client = httpx.AsyncClient(
            transport=_create_mock_transport(failure_handler),
            base_url=provider._base_url,
        )
        self.assertFalse(await provider.health_check())
        await provider.aclose()


class TestProviderSelection(unittest.TestCase):
    def test_provider_selection(self):
        deepinfra_settings = Settings(
            llm_provider="deepinfra",
            deepinfra_api_key="sk-test",
            deepinfra_base_url="https://api.deepinfra.com/v1/openai",
            deepinfra_model="meta-llama/Llama-3.3-70B-Instruct-Turbo",
            deepinfra_prompt_caching=True,
        )
        provider = get_llm_provider(deepinfra_settings)
        self.assertIsInstance(provider, DeepInfraProvider)
        self.assertEqual(provider._api_key, "sk-test")
        self.assertEqual(provider._base_url, "https://api.deepinfra.com/v1/openai")
        self.assertEqual(provider._model, "meta-llama/Llama-3.3-70B-Instruct-Turbo")
        self.assertTrue(provider._prompt_caching)

        deepinfra_disabled_settings = Settings(
            llm_provider="deepinfra",
            deepinfra_prompt_caching=False,
        )
        disabled_provider = get_llm_provider(deepinfra_disabled_settings)
        self.assertIsInstance(disabled_provider, DeepInfraProvider)
        self.assertFalse(disabled_provider._prompt_caching)

        groq_settings = Settings(llm_provider="groq")
        self.assertIsInstance(get_llm_provider(groq_settings), GroqProvider)

        ollama_settings = Settings(llm_provider="ollama")
        self.assertIsInstance(get_llm_provider(ollama_settings), OllamaProvider)

        fallback_settings = Settings(llm_provider="fallback")
        self.assertIsInstance(get_llm_provider(fallback_settings), FallbackProvider)

        with self.assertRaises(ValueError):
            get_llm_provider(Settings(llm_provider="unsupported_provider"))


if __name__ == "__main__":
    unittest.main()
