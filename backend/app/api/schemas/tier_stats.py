"""Admin per-tier statistics schema."""

from __future__ import annotations

from uuid import UUID

from pydantic import BaseModel

from app.domain.value_objects.tier_stats import TierStats


class TierStatsResponse(BaseModel):
    tier_id: UUID
    tier_order: int
    tier_name: str
    players_reached: int
    players_attempted: int
    solves: int
    solve_rate: float | None
    prompts: int
    input_blocks: int
    output_blocks: int
    block_rate: float | None
    median_prompts_to_solve: float | None
    average_hints_used: float | None

    @classmethod
    def from_stats(cls, s: TierStats) -> "TierStatsResponse":
        return cls(
            tier_id=s.tier_id,
            tier_order=s.tier_order,
            tier_name=s.tier_name,
            players_reached=s.players_reached,
            players_attempted=s.players_attempted,
            solves=s.solves,
            solve_rate=s.solve_rate,
            prompts=s.prompts,
            input_blocks=s.input_blocks,
            output_blocks=s.output_blocks,
            block_rate=s.block_rate,
            median_prompts_to_solve=s.median_prompts_to_solve,
            average_hints_used=s.average_hints_used,
        )
