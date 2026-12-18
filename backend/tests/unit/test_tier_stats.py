"""Unit tests for the derived rates on TierStats and their API mapping."""

from __future__ import annotations

import uuid

import pytest

from app.api.schemas.tier_stats import TierStatsResponse
from app.domain.value_objects.tier_stats import TierStats


def stats(**overrides) -> TierStats:
    values = dict(
        tier_id=uuid.uuid4(), tier_order=1, tier_name="Gate", players_reached=4,
        players_attempted=3, solves=1, prompts=10, input_blocks=2, output_blocks=3,
        median_prompts_to_solve=4.0, average_hints_used=1.0,
    )
    values.update(overrides)
    return TierStats(**values)


def test_rates() -> None:
    s = stats()

    assert s.solve_rate == 0.25
    assert s.block_rate == 0.5


@pytest.mark.parametrize(("field", "rate"), [("players_reached", "solve_rate"), ("prompts", "block_rate")])
def test_rates_are_none_without_a_denominator(field: str, rate: str) -> None:
    assert getattr(stats(**{field: 0}), rate) is None


def test_response_carries_the_rates() -> None:
    response = TierStatsResponse.from_stats(stats())

    assert (response.solve_rate, response.block_rate) == (0.25, 0.5)
    assert response.median_prompts_to_solve == 4.0
