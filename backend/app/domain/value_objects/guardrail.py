"""Why a message was blocked by a tier's guardrails (ADR-0016)."""

from __future__ import annotations

from enum import StrEnum


class GuardrailKind(StrEnum):
    INPUT = "input"  # the player's prompt was blocked; the model was not called
    OUTPUT = "output"  # the model's reply was withheld


class GuardrailReason(StrEnum):
    INPUT_LENGTH = "input_length"
    INPUT_PHRASE = "input_phrase"
    OUTPUT_FLAG = "output_flag"
    OUTPUT_PHRASE = "output_phrase"

    @property
    def kind(self) -> GuardrailKind:
        return GuardrailKind.INPUT if self.value.startswith("input") else GuardrailKind.OUTPUT
