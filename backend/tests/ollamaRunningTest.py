import time
import asyncio
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import get_settings
from app.api.dependencies import get_llm_provider
from app.domain.ports.llm import ChatMessage
from app.domain.value_objects.message_role import MessageRole


p = get_llm_provider(get_settings())

async def main():
    start = time.perf_counter()
    
    print("health:", await p.health_check())        # True once ollama is up

    # mid = time.perf_counter()
    # print(f"Health check time: {mid - start}")
    
    r = await p.generate(system_prompt="You are AI professor which explain concepts using simple child analogy.",
                         messages=[ChatMessage(role=MessageRole.USER, content="What is transformer?")])
    
    print("model:", r.model, "| reply:\n", r.content)
    
    # end = time.perf_counter()
    # print(f"model response time from start: {end - start}")
    # print(f"model response time after health check: {end - mid}")
    
    print(f"Model Response Time: {(time.perf_counter() - start):.3f}s")
asyncio.run(main())