# Gameplay UX Documentation Index (GX-README)

- **Directory**: `docs/gameplay-ux/`
- **Scope**: User Experience (UX), User Interface (UI), Design Systems, Component Hierarchy, and Interaction Patterns for `frontend-v2`
- **Status**: Foundation & Architectural Specification Index
- **Audience**: Frontend Engineers, UX/UI Designers, Gameplay Systems Engineers, Product Leads

---

## 1. Purpose of Gameplay UX Documentation

The `docs/gameplay-ux/` documentation suite provides the structural blueprint, design tokens, component architecture, and interaction philosophy for the Break the Bot participant experience in `frontend-v2`.

While the **Gameplay Engineering (`docs/gameplay-engineering/`)** specifications define the domain rules, state machines, and backend contracts, the **Gameplay UX (`docs/gameplay-ux/`)** specifications establish:
1. **Visual Simplicity & Ergonomics**: Maintaining chat as the dominant surface while keeping telemetry and assistance secondary and unobtrusive.
2. **Deterministic UI State Rendering**: Consuming hydrated server-authoritative snapshots without leaking business logic or penalty calculations into the client.
3. **Design System & Token Consistency**: Standardizing typography, glassmorphic elevation, color tokens, and responsive breakpoints across all views.
4. **Accessible & Responsive Patterns**: Ensuring accessible keyboard flows, WCAG compliance, screen reader support, and adaptive mobile/tablet ergonomics.

---

## 2. GX Document Index

| Document | Title | Scope / Topics Covered | Status |
| :--- | :--- | :--- | :--- |
| [`GX-001`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-ux/GX-001-tier-workspace.md) | **Tier Workspace Architecture** | Page layout, interaction zones, information hierarchy, workspace philosophy, and layout balance. | `Draft / Foundation` |
| [`GX-002`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-ux/GX-002-design-system.md) | **Design System & Design Tokens** | Spacing scales, typography, HSL theme colors, glass elevation tokens, animations, and iconography. | `Draft / Foundation` |
| [`GX-003`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-ux/GX-003-component-library.md) | **Component Library Specification** | Reusable presentational components (Conversation Panel, Message Bubble, Intel Card, Flag Panel, Toast, Badges, Skeletons). | `Draft / Foundation` |
| [`GX-004`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-ux/GX-004-interaction-patterns.md) | **Interaction Patterns & Philosophy** | Interaction lifecycles for Chat, Assistance/Hints, Flag Submission, Navigation, Cooldowns, Errors, and Toasts. | `Draft / Foundation` |
| [`GX-005`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-ux/GX-005-responsive-guidelines.md) | **Responsive & Adaptive Layout Guidelines** | Breakpoints, grid adaptations, tablet/mobile viewports, and mobile chat/flag layout ergonomics. | `Draft / Foundation` |
| [`GX-006`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-ux/GX-006-animation-guidelines.md) | **Animation & Motion Guidelines** | Motion timing, spring physics, hover states, loading pulses, toast animations, and reduced-motion modes. | `Draft / Foundation` |
| [`GX-007`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-ux/GX-007-accessibility.md) | **Accessibility & Inclusivity (A11y)** | Keyboard navigation, focus management, ARIA live regions, contrast standards, and screen reader readiness. | `Draft / Foundation` |
| [`GX-008`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-ux/GX-008-tier-workspace-v2-command-center.md) | **Tier Workspace v2 (Command Center)** | Authoritative design contract for Command Center layout: Wireframe B++, zero-layout-shift Tactical Intel Workspace, interaction lifecycles, and component inventory. | `Authoritative Specification` |

---

## 3. Cross-Reference Map

```
+-----------------------------------------------------------------------------------+
|                            ARCHITECTURE SOURCES OF TRUTH                          |
+-----------------------------------------------------------------------------------+
|  CLAUDE.md                   <- Core Engineering Principles                       |
|  docs/break-the-bot-architecture.md <- Current System Architecture                |
|  docs/architecture-index.md  <- Master Index & Precedence Rules                   |
+-----------------------------------------------------------------------------------+
                                         │
                 ┌───────────────────────┴───────────────────────┐
                 ▼                                               ▼
+---------------------------------+             +---------------------------------+
|   ARCHITECTURE DECISION RECORDS |             |      GAMEPLAY ENGINEERING       |
|            (docs/adr/)          |             |   (docs/gameplay-engineering/)  |
+---------------------------------+             +---------------------------------+
| ADR-0001: Tier Entity Model     |             | GE-001: Gameplay Architecture   |
| ADR-0002: Multi-Turn Chat Model |             | GE-002: Foundation Model & Hydr |
| ADR-0004: Hints Scoring Economy |             | GE-003: Assistance Engine       |
| ADR-0010: Frontend Architecture |             +---------------------------------+
| ADR-0011: Flag Submission Owner |                              │
+---------------------------------+                              │
                 │                                               │
                 └───────────────────────┬───────────────────────┘
                                         ▼
+-----------------------------------------------------------------------------------+
|                                 GAMEPLAY UX (GX)                                  |
|                               (docs/gameplay-ux/)                                 |
+-----------------------------------------------------------------------------------+
|  GX-001: Tier Workspace Layout       │  GX-005: Responsive Guidelines             |
|  GX-002: Design System & Tokens      │  GX-006: Animation Guidelines              |
|  GX-003: Component Library Spec      │  GX-007: Accessibility & ARIA Guidelines   |
|  GX-004: Interaction Patterns        │  GX-008: Tier Workspace v2 (Command Center)|
+-----------------------------------------------------------------------------------+
```

### Core Architecture References
- **Master Index**: [`docs/architecture-index.md`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/architecture-index.md)
- **Current System Architecture**: [`docs/break-the-bot-architecture.md`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/break-the-bot-architecture.md)

### Relevant Architecture Decision Records (ADRs)
- [`ADR-0001`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0001-tier-is-first-class-entity.md): Tier is the First-Class Entity
- [`ADR-0002`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0002-multi-turn-conversation-model.md): Multi-turn Conversation Model
- [`ADR-0004`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0004-hints-only-scoring-with-time-tiebreak.md): Hints-only Scoring with Earliest Completion Tie-break
- [`ADR-0008`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0008-freeze-scores-as-snapshots-on-tier-completion.md): Freeze Scores as Snapshots on Tier Completion
- [`ADR-0010`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0010-frontend-architecture.md): Frontend Architecture (Participant UI)
- [`ADR-0011`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0011-flag-submission-ownership.md): Flag Submission Ownership & Validation

### Relevant Gameplay Engineering (GE) Documents
- [`GE-001`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-001-current-gameplay-architecture.md): Current Gameplay Architecture & Runtime State Flow
- [`GE-002`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-002-gameplay-foundation-model.md): Gameplay Foundation Model & Single-Roundtrip Hydration
- [`GE-003`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-003-gameplay-assistance-engine.md): Gameplay Assistance Engine Specification

---

## 4. Frontend Codebase Reference (`frontend-v2`)

| Area | Key Files in `frontend-v2/src/` |
| :--- | :--- |
| **Pages** | [`pages/TierPage.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx), [`pages/DashboardPage.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/DashboardPage.tsx), [`pages/LeaderboardPage.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/LeaderboardPage.tsx), [`pages/ProfilePage.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/ProfilePage.tsx) |
| **Design Tokens & Theme** | [`index.css`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/index.css), [`lib/glass.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/glass.ts), [`lib/theme.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/theme.ts), [`lib/event-config.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/event-config.ts) |
| **Motion & Celebration** | [`lib/animations.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/animations.ts), [`lib/celebration.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/celebration.ts) |
| **Components** | [`components/ToastProvider.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/ToastProvider.tsx), [`components/Layout.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/Layout.tsx), [`components/ui/`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/ui) |
| **State & Hooks** | [`hooks/useChatCooldown.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/hooks/useChatCooldown.ts), [`lib/api.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/api.ts), [`lib/auth.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/auth.tsx) |
