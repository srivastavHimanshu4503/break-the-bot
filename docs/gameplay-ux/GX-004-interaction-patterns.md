# GX-004: Interaction Patterns & Philosophy

- **Document Version**: 0.1.0 (Foundation Template)
- **Current Status**: Draft / Foundation Specification
- **Scope**: User Interaction Lifecycles, Feedback Loops, Guardrails, and State Transitions for `frontend-v2`
- **Ownership**: Frontend Engineering & Interaction Design
- **Primary Source Code**:
  - [`frontend-v2/src/pages/TierPage.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx)
  - [`frontend-v2/src/hooks/useChatCooldown.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/hooks/useChatCooldown.ts)
  - [`frontend-v2/src/components/ToastProvider.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/ToastProvider.tsx)

---

## 1. Purpose

This document outlines the core interaction patterns, feedback loops, and state transitions governing the Break the Bot participant experience. It formalizes how users interact with Chat prompts, Assistance/Hints, Flag Submissions, and Cooldowns, ensuring predictable, responsive, and ergonomic gameplay.

---

## 2. Dependencies & Context

### Dependencies
- **React Query Cache**: Manages asynchronous server mutations and optimistic feedback.
- **`useChatCooldown` Hook**: Controls rate-limiting, pacing timers, and input disabling.
- **Toast Subsystem**: Delivers lightweight out-of-band feedback.

### Related ADRs
- [`ADR-0002`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0002-multi-turn-conversation-model.md): Multi-turn Conversation Model
- [`ADR-0004`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0004-hints-only-scoring-with-time-tiebreak.md): Hints Scoring Economy
- [`ADR-0010`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0010-frontend-architecture.md): Frontend Architecture
- [`ADR-0011`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0011-flag-submission-ownership.md): Flag Submission Ownership

### Related GE Docs
- [`GE-001`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-001-current-gameplay-architecture.md): Gameplay Architecture
- [`GE-002`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-002-gameplay-foundation-model.md): Gameplay Foundation Model
- [`GE-003`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-003-gameplay-assistance-engine.md): Gameplay Assistance Engine

---

## 3. Interaction Lifecycles & Placeholders

### 3.1 Chat Interaction Lifecycle
```
[ User Enters Text ] ──> [ Press Enter / Send ] ──> [ Optimistic Append User Message ]
                                                            │
                                                            ▼
                                                [ Start Analyzing Spinner ]
                                                            │
                                                            ▼
                                                [ Receive AI Stream/Response ]
                                                            │
                                                            ▼
                                                [ Trigger Pacing Cooldown (5s) ]
```
<!-- TODO: Document optimistic update rollback rules, auto-scroll pinning logic, and Enter key throttling -->

### 3.2 Hints & Assistance Interaction Lifecycle
```
[ Click Intel Card ]
       │
       ├── [ If LOCKED ] ─────> [ Trigger Error Toast: "Reveal Intel #N before..." ]
       │
       └── [ If AVAILABLE ] ──> [ Send api.revealHint() ] ──> [ Expand Card Content ]
                                                                      │
                                                                      ▼
                                                          [ Invalidate Tier Query ]
```
<!-- TODO: Document single-card expansion ergonomics, non-intrusive penalty tag updates, and error toast handling -->

### 3.3 Flag Submission & Validation Lifecycle
<!-- TODO: Document empty validation guard, submission pending state, invalid flag rejection banner, and celebration trigger on success -->

### 3.4 Navigation & Mission Switching
<!-- TODO: Document transition flows between Dashboard -> Tier Page -> Next Tier upon completion -->

### 3.5 Loading & Skeleton Transitions
<!-- TODO: Document initial page hydration skeletons, analyzing pulse states, and query caching transitions -->

### 3.6 Error Feedback Philosophy
<!-- TODO: Document error categorization: Form-level validation vs API network errors vs Out-of-order toast notifications -->

### 3.7 Success & Celebration States
<!-- TODO: Document canvas confetti execution (`lib/celebration.ts`), completion badge transition, and input locking -->

---

## 4. Interaction Guardrails & Invariants

1. **No Chat Pollution**: Hint operations and system state changes must never inject synthetic text bubbles into the conversation stream.
2. **Zero Form Double-Submit**: All submit triggers must disable immediately upon invocation (`isPending`).
3. **Pacing Enforcement**: Chat inputs remain disabled during both generation and the post-generation cooldown period.

---

## 5. Future Work & Implementation Roadmap

- [ ] Implement retry actions for failed chat prompt submissions.
- [ ] Add auto-focus management when switching between chat prompt and flag submission inputs.
- [ ] Implement keyboard shortcut for flag submission (`Ctrl+Enter` / `Cmd+Enter`).

---

## 6. TODO

- [ ] **TODO-GX-004-01**: Document optimistic UI failure reconciliation flows.
- [ ] **TODO-GX-004-02**: Formalize interaction sound effects (SFX) specifications if audio feedback is introduced.
- [ ] **TODO-GX-004-03**: Create interaction state machine diagrams for flag validation lifecycle.
