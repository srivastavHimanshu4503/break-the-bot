"""Per-tier play statistics for admins tuning an event (read model, never stored)."""

from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class TierStats:
    tier_id: UUID
    tier_order: int
    tier_name: str
    # Enrolled players who have unlocked this tier.
    players_reached: int
    # Players who sent this tier at least one prompt.
    players_attempted: int
    solves: int
    # Prompts sent to this tier, archived conversations included.
    prompts: int
    input_blocks: int
    output_blocks: int
    # Among solvers: median prompts sent before the solve, and mean hints revealed.
    median_prompts_to_solve: float | None
    average_hints_used: float | None

    @property
    def solve_rate(self) -> float | None:
        """Solves per player who reached the tier."""
        return self.solves / self.players_reached if self.players_reached else None

    @property
    def block_rate(self) -> float | None:
        """Share of prompts the guardrails refused or whose reply they withheld."""
        return (self.input_blocks + self.output_blocks) / self.prompts if self.prompts else None
