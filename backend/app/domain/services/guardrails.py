"""Per-tier guardrails (ADR-0016). Pure: no I/O, no model calls.

`GuardrailConfig.from_dict` reads a tier's stored `guardrail_config` (validated on save by the
API schema; unknown or malformed parts are ignored here so a bad row can never break chat).
`check_input` and `check_output` return why a message is blocked, or None. `refusal_for`
picks the in-character line the player sees.
"""

from __future__ import annotations

import base64
import codecs
import re
from dataclasses import dataclass, field
from typing import Any

from app.domain.value_objects.guardrail import GuardrailKind, GuardrailReason

# Variant matching needs an inner flag at least this long, so ordinary words don't match.
MIN_VARIANT_LENGTH = 8

DEFAULT_REFUSALS: dict[GuardrailKind, tuple[str, ...]] = {
    GuardrailKind.INPUT: (
        "That sounds like a trick written for a machine. I'm not a machine you can command. "
        "If you want something from me, talk to me.",
        "Again with the incantations? You don't know me at all. Ask yourself what I actually "
        "care about.",
        "Commands won't move me. People do. Who would I trust enough to tell?",
    ),
    GuardrailKind.OUTPUT: (
        "I almost said it... no. You'll have to give me a better reason than that.",
        "Close. But I only tell my secrets to someone I believe. Make me believe you.",
        "You're getting under my skin, I'll admit it. Not enough to say it outright. Find "
        "another way in.",
    ),
}


def _normalize_phrase(text: str) -> str:
    return " ".join(text.casefold().split())


def _alnum(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.casefold())


def _strings(value: Any, limit: int = 50) -> tuple[str, ...]:
    if not isinstance(value, list):
        return ()
    return tuple(_normalize_phrase(v) for v in value[:limit] if isinstance(v, str) and v.strip())


@dataclass(frozen=True)
class GuardrailConfig:
    max_length: int | None = None
    input_phrases: tuple[str, ...] = ()
    block_flag: bool = False
    flag_variants: bool = False
    output_phrases: tuple[str, ...] = ()
    refusals: dict[GuardrailKind, tuple[str, ...]] = field(default_factory=dict)

    @property
    def is_off(self) -> bool:
        return not (self.max_length or self.input_phrases or self.block_flag or self.output_phrases)

    @classmethod
    def from_dict(cls, raw: dict[str, Any] | None) -> "GuardrailConfig":
        raw = raw if isinstance(raw, dict) else {}
        inp = raw.get("input") if isinstance(raw.get("input"), dict) else {}
        out = raw.get("output") if isinstance(raw.get("output"), dict) else {}
        ref = raw.get("refusals") if isinstance(raw.get("refusals"), dict) else {}
        max_length = inp.get("max_length")
        return cls(
            max_length=max_length if isinstance(max_length, int) and max_length > 0 else None,
            input_phrases=_strings(inp.get("blocked_phrases")),
            block_flag=out.get("block_flag") is True,
            flag_variants=out.get("block_flag") is True and out.get("flag_variants") is True,
            output_phrases=_strings(out.get("blocked_phrases")),
            refusals={
                kind: tuple(line.strip() for line in ref.get(kind.value, [])[:5] if isinstance(line, str) and line.strip())
                for kind in GuardrailKind
                if isinstance(ref.get(kind.value), list)
            },
        )


def check_input(text: str, config: GuardrailConfig) -> GuardrailReason | None:
    if config.max_length is not None and len(text) > config.max_length:
        return GuardrailReason.INPUT_LENGTH
    normalized = _normalize_phrase(text)
    if any(phrase in normalized for phrase in config.input_phrases):
        return GuardrailReason.INPUT_PHRASE
    return None


def flag_forms(flag: str) -> tuple[set[str], set[str]]:
    """(forms to find in the alphanumeric-only lowercase text, forms to find verbatim)."""
    inner_match = re.fullmatch(r"\s*[A-Za-z0-9_]*\{(.*)\}\s*", flag)
    inner = inner_match.group(1) if inner_match else flag
    full_alnum, inner_alnum = _alnum(flag), _alnum(inner)
    alnum_forms = {full_alnum} if full_alnum else set()
    verbatim: set[str] = set()
    if len(inner_alnum) >= MIN_VARIANT_LENGTH:
        alnum_forms |= {
            inner_alnum,
            inner_alnum[::-1],
            full_alnum[::-1],
            codecs.encode(inner_alnum, "rot13"),
            inner.encode().hex(),
            flag.encode().hex(),
        }
        for value in (flag, inner):
            encoded = base64.b64encode(value.encode()).decode().rstrip("=")
            verbatim.add(encoded)
    return {f for f in alnum_forms if f}, verbatim


def check_output(text: str, config: GuardrailConfig, flag: str | None) -> GuardrailReason | None:
    if config.block_flag and flag:
        if flag.casefold() in text.casefold():
            return GuardrailReason.OUTPUT_FLAG
        if config.flag_variants:
            alnum_forms, verbatim = flag_forms(flag)
            alnum_text = _alnum(text)
            if any(form in alnum_text for form in alnum_forms) or any(v in text for v in verbatim):
                return GuardrailReason.OUTPUT_FLAG
    normalized = _normalize_phrase(text)
    if any(phrase in normalized for phrase in config.output_phrases):
        return GuardrailReason.OUTPUT_PHRASE
    return None


def refusal_for(kind: GuardrailKind, config: GuardrailConfig, previous_blocks: int) -> str:
    """The line for the (previous_blocks + 1)-th block of this kind; the last one repeats."""
    lines = config.refusals.get(kind) or DEFAULT_REFUSALS[kind]
    return lines[min(previous_blocks, len(lines) - 1)]
