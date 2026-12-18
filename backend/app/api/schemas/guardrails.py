"""Guardrail configuration schema (ADR-0016), validated when an admin saves a tier.

The stored shape is `tiers.guardrail_config`. `{}` means every guardrail is off. Admins enter
plain phrases, never regular expressions; matching ignores case and extra spaces.
"""

from __future__ import annotations

from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Phrase = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Refusal = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class InputGuardrails(_Strict):
    max_length: int | None = Field(default=None, ge=1, le=2000)
    blocked_phrases: list[Phrase] = Field(default_factory=list, max_length=50)


class OutputGuardrails(_Strict):
    block_flag: bool = False
    flag_variants: bool = False
    blocked_phrases: list[Phrase] = Field(default_factory=list, max_length=50)

    @model_validator(mode="after")
    def _variants_need_flag(self) -> "OutputGuardrails":
        if self.flag_variants and not self.block_flag:
            raise ValueError("flag_variants needs block_flag")
        return self


class Refusals(_Strict):
    """In-character lines, used in order on repeated blocks (the last repeats)."""

    input: list[Refusal] = Field(default_factory=list, max_length=5)
    output: list[Refusal] = Field(default_factory=list, max_length=5)


class GuardrailSettings(_Strict):
    input: InputGuardrails | None = None
    output: OutputGuardrails | None = None
    refusals: Refusals | None = None

    def to_stored(self) -> dict[str, Any]:
        """The JSON stored on the tier: defaults and empty parts dropped; `{}` when all is off."""
        data = self.model_dump(exclude_defaults=True)
        return {key: value for key, value in data.items() if value}
