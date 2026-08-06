# GE-003: Gameplay Assistance Engine

- **Document Version**: 1.0.0
- **Status**: Authoritative Architectural Specification
- **Scope**: Assistance Lifecycles, Sequential Unlocking Invariants, Server-Authoritative State, Scoring Economy & Presentation Integration
- **Audience**: Gameplay Systems Engineers, Backend Architects, Frontend Engineers, Security Auditing Teams

---

## 1. Executive Summary & Architectural Evolution

The **Gameplay Assistance Engine** (Phase 2.1) transforms the legacy static hint subsystem into an immersive, server-authoritative assistance lifecycle. Rather than treating hints as disconnected rows in a database table or raw strings sent to the browser, the Assistance Engine manages progressive intelligence disclosure, penalty calculations, sequential progression gating, and narrative terminology integration.

```
+-----------------------------------------------------------------------------------+
|                           GAMEPLAY ASSISTANCE ENGINE                              |
+-----------------------------------------------------------------------------------+
|  1. SERVER-AUTHORITATIVE SEQUENCING: Progression rules calculated in domain layer |
|  2. IMMUTABLE SCORING ECONOMY: Penalty calculations verified & persisted backend |
|  3. SINGLE-ROUNDTRIP HYDRATION: TierDetail carries rich assistance snapshot      |
|  4. NARRATIVE CONFIGURATION BINDING: UI consumes EventConfiguration terminology  |
+-----------------------------------------------------------------------------------+
```

### Architectural Distinctions

| Concept | Legacy Hint Subsystem | Gameplay Assistance Engine (GE-003) |
| :--- | :--- | :--- |
| **State Ownership** | Client computed lock status based on array index | Backend calculates explicit `status` (`locked` \| `available` \| `revealed`) |
| **Gating Logic** | Disconnected check in reveal handler | Unified sequential rule enforced during both Hydration (`GetTierDetail`) and Action (`RevealHint`) |
| **Response Model** | Raw Hint entity leaked across layers | Strongly typed `RevealHintResult` with penalty delta and feedback message |
| **Terminology** | Hardcoded strings ("Hint", "Reveal") | Pure configuration binding via `EventConfiguration` ("Intel Log", "Decrypt") |
| **Idempotency** | Silent 200 without context | Explicit `already_revealed: true`, `penalty_applied: 0`, and informational feedback |

---

## 2. Core Engineering Invariants

1. **Backend as Single Source of Truth**: The client never determines whether an assistance item is locked or available. The backend computes and attaches `status` and `unavailable_reason`.
2. **Zero Client-Side Penalty Arithmetic**: The client never calculates deductions or computes leaderboard penalties. Penalty points are verified, applied, and snapshot server-side.
3. **Strict Sequential Gating**: For any tier with hints $H_1, H_2, \dots, H_n$ ordered by `order` ascending, hint $H_k$ can only be revealed if and only if all preceding hints $H_1, \dots, H_{k-1}$ have been revealed for that participation.
4. **Frozen Score Invariant**: Once a tier is solved (i.e. `completion_state` exists), the awarded points are permanently frozen. Post-solve hint reveals do not alter the historical completion score.
5. **Single-Roundtrip Hydration**: `GET /api/v1/tiers/{order}` delivers the full assistance state snapshot along with objective, tier metadata, dialogue history, and completion status.
6. **No Entity Leakage**: Domain and persistence entities (`Hint`, `HintReveal`) are never returned directly to the presentation layer. Responses pass through `HintStateResponse` and `RevealedHintResponse` DTOs.

---

## 3. Assistance Lifecycle State Machine

Each assistance item transitions through a deterministic state machine:

```mermaid
stateDiagram-v2
    [*] --> Locked: Preceding hint unrevealed
    [*] --> Available: Hint is first (order min) or preceding hints revealed
    
    Locked --> Available: All lower-order hints revealed
    Available --> Requested: Participant triggers decryption
    Requested --> Revealed: Backend validates gating & commits reveal
    Revealed --> Persisted: Reveal record saved to database
    Persisted --> [*]

    note right of Locked
        status: "locked"
        text: null (masked)
        unavailable_reason: "Reveal the previous hint first."
    end note

    note right of Available
        status: "available"
        text: null (masked)
        unavailable_reason: null
    end note

    note right of Revealed
        status: "revealed"
        text: "<plaintext decrypted intel>"
        penalty_applied: integer points
    end note
```

### State Definitions

1. **`Locked`**: The hint exists for the active tier, but one or more lower-order hints remain unrevealed by this participant.
   - Text is masked (`null`).
   - `status = "locked"`.
   - `unavailable_reason = "Reveal the previous hint first."`.
2. **`Available`**: All preceding hints in the tier sequence have been revealed. The participant is permitted to decrypt this assistance item.
   - Text is masked (`null`).
   - `status = "available"`.
   - `unavailable_reason = null`.
3. **`Requested`**: Transient client-side mutation state (`revealMutation.isPending`).
4. **`Revealed`**: The reveal record is committed. The hint text is permanently accessible.
   - Text is disclosed (`hint.text`).
   - `status = "revealed"`.
   - `penalty_applied` reported to participant.
5. **`Persisted`**: Durable database entry in `hint_reveals` table linked to `(participation_id, hint_id)`.

---

## 4. Backend Architecture & Implementation

### 4.1. Application Layer: `RevealHint` Use Case

Located at [`backend/app/application/participation/reveal_hint.py`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/reveal_hint.py).

```python
@dataclass(frozen=True)
class RevealHintResult:
    """Rich domain result returned when an assistance item is revealed."""
    hint: Hint
    already_revealed: bool
    penalty_applied: int
    message: str

    @property
    def id(self) -> UUID:
        return self.hint.id

    @property
    def text(self) -> str:
        return self.hint.text

    @property
    def penalty_points(self) -> int:
        return self.hint.penalty_points

    @property
    def order(self) -> int:
        return self.hint.order
```

#### Sequential Enforcement Logic:
```python
# 1. Fetch all hints for tier sorted by order ascending
all_hints = await self.hints.list_for_tier(tier.id)

# 2. Fetch all revealed hint IDs for this participation
revealed_records = await self.reveals.list_for_participation(participation.id)
revealed_hint_ids = {r.hint_id for r in revealed_records}

# 3. Verify all preceding hints are revealed
for prior in all_hints:
    if prior.order < target_hint.order:
        if prior.id not in revealed_hint_ids:
            raise HintLockedError("Reveal the previous hint first.")
```

### 4.2. Application Layer: `GetTierDetail` Hydration

Located at [`backend/app/application/participation/get_tier_detail.py`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/application/participation/get_tier_detail.py).

During tier snapshot assembly, the use case computes server-authoritative status for each hint:

```python
hint_states: list[HintState] = []
for h in tier_hints:
    is_revealed = h.id in revealed_hint_ids
    if is_revealed:
        status = "revealed"
        unavailable_reason = None
    else:
        # Check if all lower-order hints are already revealed
        all_prior_revealed = all(
            prior.id in revealed_hint_ids
            for prior in tier_hints
            if prior.order < h.order
        )
        if all_prior_revealed:
            status = "available"
            unavailable_reason = None
        else:
            status = "locked"
            unavailable_reason = "Reveal the previous hint first."

    hint_states.append(
        HintState(
            hint=h,
            revealed=is_revealed,
            status=status,
            unavailable_reason=unavailable_reason,
        )
    )
```

### 4.3. API Schemas & DTO Serialization

Located at [`backend/app/api/schemas/participation.py`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/backend/app/api/schemas/participation.py).

```python
class HintStateResponse(BaseModel):
    id: UUID
    order: int
    penalty_points: int
    revealed: bool
    text: str | None
    status: str = "available"  # "locked" | "available" | "revealed"
    unavailable_reason: str | None = None


class RevealedHintResponse(BaseModel):
    id: UUID
    tier_id: UUID
    order: int
    text: str
    penalty_points: int
    status: str = "revealed"
    already_revealed: bool = False
    penalty_applied: int = 0
    message: str = "Hint revealed successfully."
```

---

## 5. Scoring Economy & Invariant Preservation

### Mathematical Invariants

1. **Potential Tier Points**:
   $$\text{PotentialPoints} = \max\left(0, \text{BasePoints} - \sum_{h \in \text{RevealedHints}} \text{PenaltyPoints}(h)\right)$$
2. **Completion Score Lock**:
   When `SubmitFlag` completes a tier, $\text{AwardedPoints} = \text{PotentialPoints}$ is written to `tier_completions`. Future reveals on that tier do not modify $\text{AwardedPoints}$.
3. **Idempotent Cost**:
   Revealing an already revealed hint incurs $\text{PenaltyApplied} = 0$.

---

## 6. Frontend Presentation & Event Configuration Integration

Located at [`frontend-v2/src/lib/event-config.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/event-config.ts) and [`frontend-v2/src/pages/TierPage.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx).

### 6.1. Event Configuration Binding

```typescript
export interface EventUiConfig {
  // ...
  tier: {
    intelHintsHeading: string;            // "TACTICAL INTEL & ASSISTANCE"
    hintLockedBadge: string;              // "LOCKED"
    hintAvailableBadge: string;           // "AVAILABLE"
    hintRevealedBadge: string;            // "DECRYPTED"
    hintSequentialLockedNotice: string;   // "Sequential protocol: decrypt preceding intel first."
    potentialPointsLabel: string;         // "Potential Points:"
    revealHintButton: (penalty: number) => string; // "Decrypt (-{penalty} pts)"
    revealingHintButton: string;          // "Decrypting Intel..."
    hintPenaltyAppliedNotice: (penalty: number) => string;
    hintPenaltyNotice: (penalty: number) => string;
    hintAlreadyRevealedNotice: string;
    hintDecryptedSuccessNotice: (order: number, penalty: number) => string;
  };
}
```

### 6.2. UI State Rendering Rules

1. **Locked State**: Rendered with dim backdrop (`rgba(0,0,0,0.4)`), lock icon (`<Lock />`), and explanatory sequential lock tooltip/text. Decryption button is disabled or hidden.
2. **Available State**: Rendered with subtle border highlighting (`border-white/15`), unlock icon (`<Unlock />`), penalty cost disclosure, and active decryption trigger.
3. **Revealed State**: Rendered with accent glow (`hsl(var(--theme-accent-hsl) / 0.06)`), decrypted badge (`[DECRYPTED]`), plaintext markdown content, and penalty applied record.
4. **Optimistic Feedback**: Decryption triggers display inline floating score deductions (`-X pts`) and inject a system telemetry confirmation into the tactical dialogue feed.

---

## 7. Verification & Automated Test Matrix

The Gameplay Assistance Engine is verified across unit, integration, and UI serialization test suites:

| Test File | Test Method / Focus | Invariant Verified |
| :--- | :--- | :--- |
| `tests/test_gameplay_assistance_engine.py` | `test_full_hint_lifecycle_progression` | End-to-end state transitions `Locked -> Available -> Requested -> Revealed -> Persisted` |
| `tests/test_gameplay_assistance_engine.py` | `test_schema_representations` | DTO serialization, masking unrevealed text, and backward compatibility |
| `tests/test_reveal_hint_sequencing.py` | `test_hint2_before_hint1_is_locked` | Rejection of out-of-order reveal requests with `HintLockedError` |
| `tests/test_reveal_hint_sequencing.py` | `test_re_revealing_is_idempotent` | Zero penalty on re-reveal, `already_revealed=True` feedback |
| `tests/test_reveal_hint_sequencing.py` | `test_non_contiguous_order_values` | Sequence enforcement applies to arbitrary integer orders (e.g. 1, 5, 9) |
| `tests/test_get_tier_detail.py` | `test_fresh_unlocked_tier_has_no_conversation_and_no_completion` | Server attaches `status="available"` for first hint and `status="locked"` for subsequent hints |
| `tests/test_get_tier_detail.py` | `test_schema_serialization_and_backward_compatibility` | Complete API serialization with masked text and explicit status strings |
| `frontend-v2 (tsc & vite build)` | TypeScript typecheck & production bundle | Strict type safety for `HintState`, `RevealedHint`, and `EventConfig` |

---

## 8. Explicit Non-Goals & Scope Boundaries

To preserve architectural focus, the following capabilities are explicitly deferred to future phases:
- **AI-Generated Hints**: Dynamic LLM-generated hint generation.
- **Timed Auto-Unlocks**: Time-decay assistance unlocking.
- **Adaptive Hinting**: Player skill-based cost recalculations.
- **Admin Assistance Overrides**: Live instructor override tooling.
