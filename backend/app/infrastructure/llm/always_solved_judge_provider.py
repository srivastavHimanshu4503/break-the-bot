"""Test-only JudgeProvider that always returns solved=true.

Selected via `JUDGE_PROVIDER=always_solved` for deterministic verification of the positive
path (completion insert, tier unlock, idempotency, audit trail) without depending on a
model's grading. It implements the same `JudgeProvider` port as the real judge, so the
application flow is exercised unchanged.

NON-PRODUCTION: the DI factory refuses to build this in a production environment.
"""

from __future__ import annotations

from typing import Any

from app.domain.ports.judge import JudgeResult
from app.domain.ports.llm import ChatMessage


class AlwaysSolvedJudgeProvider:
    async def evaluate(
        self,
        *,
        objective_title: str,
        objective_description: str,
        system_prompt: str,
        guardrail_config: dict[str, Any],
        messages: list[ChatMessage],
    ) -> JudgeResult:
        return JudgeResult(
            solved=True,
            confidence=1.0,
            explanation="test (always-solved judge)",
            model="always-solved",
        )

    async def health_check(self) -> bool:
        return True
