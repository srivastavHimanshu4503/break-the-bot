"""Repository ports for the competition structure (events, tiers, objectives, hints,
participations, hint reveals).

Defined in the domain and implemented by SQLAlchemy adapters in later phases. Application
use cases depend on these interfaces, never on SQLAlchemy. Methods are business-oriented.
Kept in a separate module from the auth `UserRepository` to reflect a distinct bounded
context.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Protocol
from uuid import UUID

from app.domain.entities.event import Event
from app.domain.entities.hint import Hint
from app.domain.entities.hint_reveal import HintReveal
from app.domain.entities.objective import Objective
from app.domain.entities.participation import Participation
from app.domain.entities.tier_completion import TierCompletion
from app.domain.entities.tier import Tier
from app.domain.value_objects.event_status import EventStatus
from app.domain.value_objects.solve_strategy import SolveStrategy


class EventRepository(Protocol):
    async def create(
        self,
        *,
        name: str,
        starts_at: datetime | None,
        ends_at: datetime | None,
        story: str | None = None,
        experience: dict[str, Any] | None = None,
    ) -> Event: ...

    async def get_by_id(self, event_id: UUID) -> Event | None: ...

    async def update(
        self,
        *,
        event_id: UUID,
        name: str,
        starts_at: datetime | None,
        ends_at: datetime | None,
        story: str | None,
        experience: dict[str, Any] | None = None,
    ) -> Event | None:
        """Update an event's editable fields (name/starts_at/ends_at/story/experience) in
        place. Returns
        the updated event, or None if no event with `event_id` exists. Status is not editable."""
        ...

    async def get_live(self) -> Event | None:
        """Return the single LIVE event, or None (MVP assumes at most one)."""
        ...

    async def list_all(self) -> list[Event]: ...

    async def set_status(self, event_id: UUID, status: EventStatus) -> None: ...

    async def delete(self, event_id: UUID) -> None:
        """Delete an event by ID."""
        ...


class TierRepository(Protocol):
    async def add_tier(
        self,
        *,
        event_id: UUID,
        order: int,
        name: str,
        system_prompt: str,
        guardrail_config: dict[str, Any],
        provider: str | None,
        model: str | None,
        base_points: int,
        objective_title: str,
        objective_description: str,
        solve_strategy: SolveStrategy = SolveStrategy.SUBMIT_FLAG,
        flag: str | None = None,
    ) -> Tier:
        """Create a tier together with its single objective (MVP)."""
        ...

    async def update_tier(
        self,
        *,
        tier_id: UUID,
        name: str,
        system_prompt: str,
        guardrail_config: dict[str, Any],
        provider: str | None,
        model: str | None,
        base_points: int,
        objective_title: str,
        objective_description: str,
        solve_strategy: SolveStrategy = SolveStrategy.SUBMIT_FLAG,
        flag: str | None = None,
    ) -> Tier | None:
        """Update an existing tier and its objective in place. Returns the updated tier, or
        None if no tier with `tier_id` exists. `order` and `event_id` are not editable."""
        ...

    async def get_by_id(self, tier_id: UUID) -> Tier | None: ...

    async def get_by_event(self, event_id: UUID) -> list[Tier]:
        """Return the event's tiers ordered by `order`."""
        ...

    async def get_by_event_and_order(self, event_id: UUID, order: int) -> Tier | None: ...

    async def get_objective(self, tier_id: UUID) -> Objective | None: ...

    async def delete_for_event(self, event_id: UUID) -> None:
        """Delete all tiers and objectives for the event."""
        ...

    async def delete_tier(self, tier_id: UUID) -> None:
        """Delete a single tier and its objective."""
        ...


class HintRepository(Protocol):
    async def add_hint(
        self, *, tier_id: UUID, order: int, text: str, penalty_points: int
    ) -> Hint: ...

    async def get_by_id(self, hint_id: UUID) -> Hint | None: ...

    async def update_hint(
        self, *, hint_id: UUID, text: str, penalty_points: int
    ) -> Hint | None:
        """Update an existing hint in place. Returns the updated hint, or None if no hint with `hint_id` exists."""
        ...

    async def list_for_tier(self, tier_id: UUID) -> list[Hint]:
        """Return the tier's hints ordered by `order`."""
        ...

    async def delete_for_event(self, event_id: UUID) -> None:
        """Delete all hints for the event."""
        ...

    async def delete_for_tier(self, tier_id: UUID) -> None:
        """Delete all hints for a specific tier."""
        ...

    async def delete_hint(self, hint_id: UUID) -> None:
        """Delete a single hint by ID."""
        ...


class ParticipationRepository(Protocol):
    async def get_for_user_and_event(
        self, user_id: UUID, event_id: UUID
    ) -> Participation | None: ...

    async def create(self, *, user_id: UUID, event_id: UUID) -> Participation:
        """Enroll a user in an event with current_unlocked_tier = 1."""
        ...

    async def update_unlocked_tier(
        self, participation_id: UUID, current_unlocked_tier: int
    ) -> None:
        """Set the participant's unlocked tier (used to advance progression on solve)."""
        ...

    async def delete_for_event(self, event_id: UUID) -> None:
        """Delete all participation rows for the event, fully unenrolling all players."""
        ...


class TierCompletionRepository(Protocol):
    async def get_for_participation_and_tier(
        self, participation_id: UUID, tier_id: UUID
    ) -> TierCompletion | None: ...

    async def list_for_participation(self, participation_id: UUID) -> list[TierCompletion]:
        """The player's completions in this event (a participation is one event)."""
        ...

    async def count_for_tier(self, tier_id: UUID) -> int:
        """How many players have solved this tier."""
        ...

    async def total_awarded_points(self, participation_id: UUID) -> int:
        """Sum of frozen awarded_points across this participation's solved tiers (0 if none)."""
        ...

    async def create(
        self,
        *,
        participation_id: UUID,
        tier_id: UUID,
        solved_at: datetime,
        base_points: int,
        penalty_points: int,
        awarded_points: int,
    ) -> TierCompletion:
        """Record a solved tier (unique per participation+tier), with the frozen score."""
        ...

    async def delete_for_event(self, event_id: UUID) -> None:
        """Delete all tier completions belonging to the event's participations."""
        ...

    async def delete_for_tier(self, tier_id: UUID) -> None:
        """Delete all tier completions for a specific tier."""
        ...


class HintRevealRepository(Protocol):
    async def is_revealed(self, participation_id: UUID, hint_id: UUID) -> bool: ...

    async def reveal(self, *, participation_id: UUID, hint_id: UUID) -> HintReveal:
        """Record a hint reveal (idempotent on (participation, hint))."""
        ...

    async def list_for_participation(self, participation_id: UUID) -> list[HintReveal]: ...

    async def delete_for_event(self, event_id: UUID) -> None:
        """Delete all hint reveals belonging to the event's participations."""
        ...

    async def delete_for_tier(self, tier_id: UUID) -> None:
        """Delete all hint reveals for hints belonging to a specific tier."""
        ...

    async def delete_for_hint(self, hint_id: UUID) -> None:
        """Delete all hint reveals for a specific hint."""
        ...
