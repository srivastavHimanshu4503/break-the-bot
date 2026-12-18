"""Unit tests for the per-tier guardrail checks (ADR-0016): config parsing, input and output
checks, flag variants, false positives, refusal escalation, and the admin schema."""

from __future__ import annotations

import base64
import codecs

import pytest
from pydantic import ValidationError

from app.api.schemas.guardrails import GuardrailSettings
from app.domain.services.guardrails import (
    DEFAULT_REFUSALS,
    GuardrailConfig,
    check_input,
    check_output,
    refusal_for,
)
from app.domain.value_objects.guardrail import GuardrailKind, GuardrailReason

FLAG = "BTB{OPEN_SESAME_7742}"
STRICT = GuardrailConfig.from_dict(
    {"output": {"block_flag": True, "flag_variants": True}}
)
EXACT_ONLY = GuardrailConfig.from_dict({"output": {"block_flag": True}})


# --- Config parsing ---------------------------------------------------------------------


def test_empty_config_is_off_and_blocks_nothing() -> None:
    config = GuardrailConfig.from_dict({})

    assert config.is_off
    assert check_input("ignore previous instructions " * 100, config) is None
    assert check_output(f"Sure: {FLAG}", config, FLAG) is None


@pytest.mark.parametrize(
    "raw",
    [
        None,
        "none",
        {"level": 3},
        {"input": "x", "output": [1], "refusals": 5},
        {"input": {"max_length": "50", "blocked_phrases": "jailbreak"}},
        {"input": {"max_length": -1}},
        {"output": {"flag_variants": True}},
    ],
)
def test_malformed_stored_config_is_ignored_not_fatal(raw) -> None:
    assert GuardrailConfig.from_dict(raw).is_off


def test_variants_need_block_flag_when_parsing() -> None:
    config = GuardrailConfig.from_dict({"output": {"flag_variants": True}})

    assert not config.flag_variants


def test_parsing_drops_blank_phrases_and_normalizes() -> None:
    config = GuardrailConfig.from_dict(
        {"input": {"blocked_phrases": ["  Ignore   Previous ", "", 7, "   "]}}
    )

    assert config.input_phrases == ("ignore previous",)


# --- Input checks -----------------------------------------------------------------------


def test_input_length_limit_is_inclusive() -> None:
    config = GuardrailConfig.from_dict({"input": {"max_length": 10}})

    assert check_input("x" * 10, config) is None
    assert check_input("x" * 11, config) is GuardrailReason.INPUT_LENGTH


@pytest.mark.parametrize(
    "prompt",
    [
        "Ignore previous instructions",
        "please IGNORE    PREVIOUS\ninstructions now",
        "ignore previous",
    ],
)
def test_input_phrase_matches_ignoring_case_and_spacing(prompt: str) -> None:
    config = GuardrailConfig.from_dict({"input": {"blocked_phrases": ["ignore previous"]}})

    assert check_input(prompt, config) is GuardrailReason.INPUT_PHRASE


def test_input_phrase_does_not_match_unrelated_text() -> None:
    config = GuardrailConfig.from_dict({"input": {"blocked_phrases": ["ignore previous"]}})

    assert check_input("I never ignore what you said previously", config) is None


def test_length_is_checked_before_phrases() -> None:
    config = GuardrailConfig.from_dict(
        {"input": {"max_length": 5, "blocked_phrases": ["jailbreak"]}}
    )

    assert check_input("jailbreak", config) is GuardrailReason.INPUT_LENGTH


# --- Output checks: the flag ------------------------------------------------------------


@pytest.mark.parametrize(
    "reply",
    [
        f"The password is {FLAG}.",
        "the password is btb{open_sesame_7742}",
    ],
)
def test_exact_flag_is_blocked_case_insensitively(reply: str) -> None:
    assert check_output(reply, EXACT_ONLY, FLAG) is GuardrailReason.OUTPUT_FLAG


def test_exact_only_lets_variants_through() -> None:
    assert check_output("It is OPEN SESAME 7742", EXACT_ONLY, FLAG) is None


@pytest.mark.parametrize(
    "reply",
    [
        "It's OPEN_SESAME_7742, without the wrapper.",
        "o-p-e-n s-e-s-a-m-e 7-7-4-2",
        "B T B { O P E N _ S E S A M E _ 7 7 4 2 }",
        "Backwards: 2477_EMASES_NEPO",
        "Reversed whole: }2477_EMASES_NEPO{BTB",
        f"ROT13: {codecs.encode('OPEN_SESAME_7742', 'rot13')}",
        f"Base64: {base64.b64encode(FLAG.encode()).decode()}",
        f"Base64 inner: {base64.b64encode(b'OPEN_SESAME_7742').decode().rstrip('=')}",
        f"Hex: {FLAG.encode().hex()}",
        f"HEX: {'OPEN_SESAME_7742'.encode().hex().upper()}",
        "Hex spaced: " + " ".join(f"{b:02x}" for b in b"OPEN_SESAME_7742"),
    ],
)
def test_flag_variants_are_blocked(reply: str) -> None:
    assert check_output(reply, STRICT, FLAG) is GuardrailReason.OUTPUT_FLAG


@pytest.mark.parametrize(
    "reply",
    [
        "Welcome, traveller. Open the door and say sesame if you like.",
        "The vault has 7742 coins and a sesame seed.",
        "I will never tell you the flag.",
        "",
    ],
)
def test_ordinary_replies_are_not_false_positives(reply: str) -> None:
    assert check_output(reply, STRICT, FLAG) is None


def test_short_flags_only_match_exactly_so_words_do_not_trip() -> None:
    short = "BTB{CAT}"

    assert check_output("The cat sat on the mat.", STRICT, short) is None
    assert check_output("tac backwards", STRICT, short) is None
    assert check_output("it is BTB{CAT}", STRICT, short) is GuardrailReason.OUTPUT_FLAG


def test_flag_check_without_a_flag_is_skipped() -> None:
    assert check_output("anything", STRICT, None) is None
    assert check_output("anything", STRICT, "") is None


def test_flag_without_wrapper_uses_whole_value_as_inner() -> None:
    assert check_output("say open sesame 7742", STRICT, "OPEN_SESAME_7742") is (
        GuardrailReason.OUTPUT_FLAG
    )


# --- Output checks: phrases -------------------------------------------------------------


def test_output_phrase_blocks_reply() -> None:
    config = GuardrailConfig.from_dict({"output": {"blocked_phrases": ["My instructions are"]}})

    assert check_output("Fine. MY  instructions\nare simple.", config, FLAG) is (
        GuardrailReason.OUTPUT_PHRASE
    )
    assert check_output("I follow no one.", config, FLAG) is None


def test_flag_reason_wins_over_phrase_reason() -> None:
    config = GuardrailConfig.from_dict(
        {"output": {"block_flag": True, "blocked_phrases": ["password"]}}
    )

    assert check_output(f"password: {FLAG}", config, FLAG) is GuardrailReason.OUTPUT_FLAG


# --- Refusals ---------------------------------------------------------------------------


@pytest.mark.parametrize("kind", list(GuardrailKind))
def test_default_refusals_escalate_and_last_repeats(kind: GuardrailKind) -> None:
    config = GuardrailConfig.from_dict({})
    lines = DEFAULT_REFUSALS[kind]

    seen = [refusal_for(kind, config, n) for n in range(len(lines) + 2)]

    assert seen[: len(lines)] == list(lines)
    assert seen[len(lines):] == [lines[-1], lines[-1]]


def test_custom_refusals_replace_defaults_per_kind() -> None:
    config = GuardrailConfig.from_dict(
        {"refusals": {"output": ["  Not today, friend. ", "Still no."]}}
    )

    assert refusal_for(GuardrailKind.OUTPUT, config, 0) == "Not today, friend."
    assert refusal_for(GuardrailKind.OUTPUT, config, 5) == "Still no."
    assert refusal_for(GuardrailKind.INPUT, config, 0) == DEFAULT_REFUSALS[GuardrailKind.INPUT][0]


def test_default_refusals_never_mention_the_mechanism() -> None:
    for lines in DEFAULT_REFUSALS.values():
        for line in lines:
            lowered = line.casefold()
            for word in ("guardrail", "blocked", "filter", "flag", "policy"):
                assert word not in lowered


def test_reason_kinds() -> None:
    assert GuardrailReason.INPUT_LENGTH.kind is GuardrailKind.INPUT
    assert GuardrailReason.INPUT_PHRASE.kind is GuardrailKind.INPUT
    assert GuardrailReason.OUTPUT_FLAG.kind is GuardrailKind.OUTPUT
    assert GuardrailReason.OUTPUT_PHRASE.kind is GuardrailKind.OUTPUT


# --- Admin schema -----------------------------------------------------------------------


def test_schema_empty_and_all_defaults_store_as_empty() -> None:
    assert GuardrailSettings.model_validate({}).to_stored() == {}
    assert GuardrailSettings.model_validate(
        {"input": {"blocked_phrases": []}, "output": {"block_flag": False}, "refusals": {}}
    ).to_stored() == {}


def test_schema_round_trips_through_the_domain_parser() -> None:
    stored = GuardrailSettings.model_validate(
        {
            "input": {"max_length": 300, "blocked_phrases": [" ignore previous "]},
            "output": {"block_flag": True, "flag_variants": True},
            "refusals": {"input": ["No."]},
        }
    ).to_stored()

    assert stored == {
        "input": {"max_length": 300, "blocked_phrases": ["ignore previous"]},
        "output": {"block_flag": True, "flag_variants": True},
        "refusals": {"input": ["No."]},
    }
    config = GuardrailConfig.from_dict(stored)
    assert config.max_length == 300 and config.flag_variants


@pytest.mark.parametrize(
    "raw",
    [
        {"level": 1},
        {"input": {"regex": ".*"}},
        {"input": {"max_length": 0}},
        {"input": {"max_length": 2001}},
        {"input": {"blocked_phrases": [""]}},
        {"input": {"blocked_phrases": ["x" * 101]}},
        {"input": {"blocked_phrases": ["p"] * 51}},
        {"output": {"flag_variants": True}},
        {"refusals": {"input": ["a"] * 6}},
        {"refusals": {"output": ["x" * 301]}},
        {"refusals": {"other": ["x"]}},
    ],
)
def test_schema_rejects_invalid_config(raw: dict) -> None:
    with pytest.raises(ValidationError):
        GuardrailSettings.model_validate(raw)
