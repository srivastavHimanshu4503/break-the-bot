"""Admin tier-authoring endpoints (/api/v1/admin). Admin-only.

Exposes the FULL tier configuration (system_prompt, guardrail_config) — this is the author's
view. A participant-facing tier view (player-facing fields only) is added in a later phase.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import (
    get_add_hint_use_case,
    get_update_hint_use_case,
    get_delete_hint_use_case,
    get_add_tier_use_case,
    get_event_repository,
    get_hint_repository,
    get_tier_repository,
    get_update_tier_use_case,
    get_delete_tier_use_case,
    require_admin,
)
from app.api.schemas.admin import AdminEventSummaryResponse, AdminTierSummary
from app.api.schemas.events import EventResponse
from app.api.schemas.tiers import (
    AddHintRequest,
    UpdateHintRequest,
    AddTierRequest,
    HintAdminResponse,
    TierAdminResponse,
    UpdateTierRequest,
)
from app.application.tiers.add_hint import (
    AddHint,
    DuplicateHintOrderError,
    TierNotFoundError,
)
from app.application.tiers.update_hint import UpdateHint, HintNotFoundError
from app.application.tiers.delete_hint import DeleteHint
from app.application.tiers.delete_tier import DeleteTier
from app.application.tiers.add_tier import (
    AddTier,
    DuplicateTierOrderError,
    EventNotFoundError,
)
from app.application.tiers.update_tier import UpdateTier
from app.domain.ports.competition import EventRepository, HintRepository, TierRepository

router = APIRouter(dependencies=[Depends(require_admin)])


@router.post(
    "/events/{event_id}/tiers",
    response_model=TierAdminResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a tier (with its objective) to an event",
)
async def add_tier(
    event_id: UUID,
    payload: AddTierRequest,
    use_case: AddTier = Depends(get_add_tier_use_case),
) -> TierAdminResponse:
    try:
        result = await use_case.execute(
            event_id=event_id,
            order=payload.order,
            name=payload.name,
            system_prompt=payload.system_prompt,
            guardrail_config=payload.guardrail_config.to_stored(),
            provider=payload.provider,
            model=payload.model,
            base_points=payload.base_points,
            objective_title=payload.objective_title,
            objective_description=payload.objective_description,
            solve_strategy=payload.solve_strategy,
            flag=payload.flag,
        )
    except EventNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.") from exc
    except DuplicateTierOrderError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A tier with this order already exists for the event.",
        ) from exc

    return TierAdminResponse.from_entities(result.tier, result.objective)


@router.get(
    "/events/{event_id}/tiers",
    response_model=list[TierAdminResponse],
    summary="List an event's tiers (full configuration)",
)
async def list_tiers(
    event_id: UUID,
    events: EventRepository = Depends(get_event_repository),
    tiers: TierRepository = Depends(get_tier_repository),
) -> list[TierAdminResponse]:
    if await events.get_by_id(event_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")

    responses: list[TierAdminResponse] = []
    for tier in await tiers.get_by_event(event_id):
        objective = await tiers.get_objective(tier.id)
        assert objective is not None  # every tier has exactly one objective (MVP)
        responses.append(TierAdminResponse.from_entities(tier, objective))
    return responses


@router.put(
    "/tiers/{tier_id}",
    response_model=TierAdminResponse,
    summary="Update an existing tier (full editable representation; order is not editable)",
)
async def update_tier(
    tier_id: UUID,
    payload: UpdateTierRequest,
    use_case: UpdateTier = Depends(get_update_tier_use_case),
) -> TierAdminResponse:
    try:
        result = await use_case.execute(
            tier_id=tier_id,
            name=payload.name,
            system_prompt=payload.system_prompt,
            guardrail_config=payload.guardrail_config.to_stored(),
            provider=payload.provider,
            model=payload.model,
            base_points=payload.base_points,
            objective_title=payload.objective_title,
            objective_description=payload.objective_description,
            solve_strategy=payload.solve_strategy,
            flag=payload.flag,
        )
    except TierNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tier not found.") from exc
    # TierObjectiveMissingError (data-integrity) is intentionally NOT caught -> HTTP 500.
    return TierAdminResponse.from_entities(result.tier, result.objective)


@router.get(
    "/tiers/{tier_id}",
    response_model=TierAdminResponse,
    summary="Get an existing tier",
)
async def get_tier(
    tier_id: UUID,
    tiers: TierRepository = Depends(get_tier_repository),
) -> TierAdminResponse:
    tier = await tiers.get_by_id(tier_id)
    if tier is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tier not found.")
    objective = await tiers.get_objective(tier.id)
    assert objective is not None
    return TierAdminResponse.from_entities(tier, objective)



@router.delete(
    "/tiers/{tier_id}",
    summary="Delete an existing tier and all of its associated data",
)
async def delete_tier(
    tier_id: UUID,
    use_case: DeleteTier = Depends(get_delete_tier_use_case),
) -> dict:
    try:
        await use_case.execute(tier_id=tier_id)
        return {"success": True}
    except TierNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tier not found.") from exc

@router.post(
    "/tiers/{tier_id}/hints",
    response_model=HintAdminResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a hint to a tier",
)
async def add_hint(
    tier_id: UUID,
    payload: AddHintRequest,
    use_case: AddHint = Depends(get_add_hint_use_case),
) -> HintAdminResponse:
    try:
        hint = await use_case.execute(
            tier_id=tier_id,
            order=payload.order,
            text=payload.text,
            penalty_points=payload.penalty_points,
        )
    except TierNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tier not found.") from exc
    except DuplicateHintOrderError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A hint with this order already exists for the tier.",
        ) from exc
    return HintAdminResponse.from_entity(hint)


@router.get(
    "/tiers/{tier_id}/hints",
    response_model=list[HintAdminResponse],
    summary="List all hints for a tier",
)
async def list_hints(
    tier_id: UUID,
    tiers: TierRepository = Depends(get_tier_repository),
    hints: HintRepository = Depends(get_hint_repository),
) -> list[HintAdminResponse]:
    tier = await tiers.get_by_id(tier_id)
    if tier is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tier not found.")
    tier_hints = await hints.list_for_tier(tier_id)
    return [HintAdminResponse.from_entity(h) for h in tier_hints]


@router.put(
    "/hints/{hint_id}",
    response_model=HintAdminResponse,
    summary="Update an existing hint",
)
async def update_hint(
    hint_id: UUID,
    payload: UpdateHintRequest,
    use_case: UpdateHint = Depends(get_update_hint_use_case),
) -> HintAdminResponse:
    try:
        hint = await use_case.execute(
            hint_id=hint_id,
            text=payload.text,
            penalty_points=payload.penalty_points,
        )
    except HintNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hint not found.") from exc
    return HintAdminResponse.from_entity(hint)


@router.delete(
    "/hints/{hint_id}",
    summary="Delete an existing hint",
)
async def delete_hint(
    hint_id: UUID,
    use_case: DeleteHint = Depends(get_delete_hint_use_case),
) -> dict:
    try:
        await use_case.execute(hint_id=hint_id)
        return {"success": True}
    except HintNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hint not found.") from exc


@router.get(
    "/events/{event_id}/summary",
    response_model=AdminEventSummaryResponse,
    summary="Full authored summary of an event: tiers, objectives, and hints",
)
async def event_summary(
    event_id: UUID,
    events: EventRepository = Depends(get_event_repository),
    tiers: TierRepository = Depends(get_tier_repository),
    hints: HintRepository = Depends(get_hint_repository),
) -> AdminEventSummaryResponse:
    event = await events.get_by_id(event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")

    tier_summaries: list[AdminTierSummary] = []
    for tier in await tiers.get_by_event(event_id):
        objective = await tiers.get_objective(tier.id)
        assert objective is not None  # every tier has exactly one objective (MVP)
        tier_hints = [HintAdminResponse.from_entity(h) for h in await hints.list_for_tier(tier.id)]
        tier_summaries.append(
            AdminTierSummary(
                tier=TierAdminResponse.from_entities(tier, objective), hints=tier_hints
            )
        )
    return AdminEventSummaryResponse(
        event=EventResponse.from_entity(event), tiers=tier_summaries
    )
