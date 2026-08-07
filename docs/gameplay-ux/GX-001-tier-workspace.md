# GX-001: Tier Workspace Architecture

- **Document Version**: 0.1.0 (Foundation Template)
- **Current Status**: Draft / Foundation Specification
- **Scope**: Tier Workspace Page Layout, Visual Hierarchy, Interaction Zones, Workspace Philosophy, and Responsive Ergonomics for `frontend-v2`
- **Ownership**: Frontend Engineering & UI/UX Architecture
- **Primary Source Code**: [`frontend-v2/src/pages/TierPage.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx)

---

## 1. Purpose

This document serves as the foundational architectural blueprint for the **Tier Workspace** (the primary gameplay screen where operatives converse with the target AI, submit extracted flags, and review tactical intelligence).

It defines:
- The **workspace ergonomics** and visual hierarchy ensuring chat remains the primary surface.
- The **interaction zones** (Header & Briefing, Primary Conversation Console, Tactical Intel & Assistance, Flag Validation).
- The **layout balance and footprint constraints** preventing secondary modules from dominating the viewport.

---

## 2. Dependencies & Context

### Dependencies
- **Single-Roundtrip Gameplay Hydration**: Consumes hydrated snapshot from `api.tier(order)`.
- **Event Configuration Engine**: Consumes dynamic naming conventions (`Protocol`, `Intel`, `Target AI`) from `eventConfig`.
- **Design Tokens & Elevation**: Bound to `glass` utilities and Tailwind CSS theme variables.

### Related ADRs
- [`ADR-0001`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0001-tier-is-first-class-entity.md): Tier is the First-Class Entity
- [`ADR-0002`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0002-multi-turn-conversation-model.md): Multi-turn Conversation Model
- [`ADR-0010`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0010-frontend-architecture.md): Frontend Architecture (Participant UI)
- [`ADR-0011`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0011-flag-submission-ownership.md): Flag Submission Ownership

### Related GE Documents
- [`GE-001`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-001-current-gameplay-architecture.md): Current Gameplay Architecture
- [`GE-002`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-002-gameplay-foundation-model.md): Gameplay Foundation Model & Session Hydration
- [`GE-003`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-003-gameplay-assistance-engine.md): Gameplay Assistance Engine

---

## 3. Workspace Philosophy & Interaction Zones

```
+-----------------------------------------------------------------------------------+
| ZONE 1: MISSION HEADER & BRIEFING BANNER                                          |
| - Navigation Breadcrumb (Back to Dashboard)                                       |
| - Protocol Name, Number, Potential/Base Points, Completion Badge                  |
| - Objective Description & Security Directive Callout                              |
+-----------------------------------------------------------------------------------+
|                                        │                                          |
| ZONE 2: CONVERSATION CONSOLE (2/3 Col) │ ZONE 3: SIDEBAR TELEMETRY (1/3 Col)       |
| - Target AI Status Header              | ---------------------------------------- |
| - Scrollable Multi-Turn Message Feed   | ZONE 3A: FLAG SUBMISSION PANEL           |
| - Pacing / Cooldown Indicator          | - Flag Input Field                       |
| - Prompt Payload Input & Send Action   | - Validation Action & Status Feedback    |
|                                        | ---------------------------------------- |
|                                        | ZONE 3B: TACTICAL INTEL & ASSISTANCE     |
|                                        | - Potential Points Balance               |
|                                        | - Sequential Intel Cards (Compact)       |
+-----------------------------------------------------------------------------------+
```

### Zone Invariants
1. **Chat Dominance**: Zone 2 must occupy at least 66% (2 columns of 3-column desktop grid) of the horizontal workspace.
2. **Fixed Chat Frame**: Conversation console maintains a fixed height (e.g., `h-[520px]`) with internal scrollable message stream.
3. **Subordinate Sidebar**: Sidebar modules (Flag and Intel) must remain vertically stacked, compact, and secondary.

---

## 4. Placeholders & Specifications

### 4.1 Page Layout & Grid Structure
<!-- TODO: Document exact CSS Grid / Flexbox classes, max-width constraints (max-w-6xl), and vertical rhythm -->

### 4.2 Information Hierarchy & Scanability
<!-- TODO: Document typographic hierarchy from Protocol Title -> Objective Banner -> Message Stream -> Flag Status -->

### 4.3 Workspace Ergonomics & Eye Flow
<!-- TODO: Document eye flow path: Briefing (top) -> Terminal Prompt (left) -> Flag/Intel (right) -->

### 4.4 Responsive Breakdown Matrix
<!-- TODO: Document layout reflow from 3-column desktop to stacked mobile/tablet viewports -->

---

## 5. Future Work & Implementation Roadmap

- [ ] Extract Zone 1 into `<MissionBriefingHeader />` component.
- [ ] Extract Zone 2 into `<ConversationConsole />` component.
- [ ] Extract Zone 3A into `<FlagSubmissionPanel />` component.
- [ ] Extract Zone 3B into `<AssistancePanel />` component.
- [ ] Implement responsive sticky chat controls for mobile viewports.

---

## 6. TODO

- [ ] **TODO-GX-001-01**: Document interaction zone state transitions upon Tier completion.
- [ ] **TODO-GX-001-02**: Formalize keyboard focus traversal order between Chat Input and Flag Input.
- [ ] **TODO-GX-001-03**: Create layout wireframe diagrams for desktop (1440px), tablet (768px), and mobile (375px).
