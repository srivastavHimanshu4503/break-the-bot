# GX-003: Component Library Specification

- **Document Version**: 0.1.0 (Foundation Template)
- **Current Status**: Draft / Foundation Specification
- **Scope**: Reusable Presentational Components, State Signatures, Props Contracts, and UI Hierarchy for `frontend-v2`
- **Ownership**: Frontend Engineering & UI Component Architecture
- **Primary Source Code**:
  - [`frontend-v2/src/components/`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components)
  - [`frontend-v2/src/components/ui/`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/ui)
  - [`frontend-v2/src/components/ToastProvider.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/ToastProvider.tsx)

---

## 1. Purpose

This document specifies the architecture, interfaces, and visual behaviors for all reusable components in `frontend-v2`. It provides the technical foundation for modularizing presentational elements, ensuring clean separation of concerns, strict TypeScript contracts, and UI reusability.

---

## 2. Dependencies & Context

### Dependencies
- **UI Primitives**: Radix UI / Accessible UI primitives located in `frontend-v2/src/components/ui/`.
- **Framer Motion**: Animation wrapper components (`motion.div`, `AnimatePresence`).
- **Lucide Icons**: Standardized glyphs.

### Related ADRs
- [`ADR-0010`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0010-frontend-architecture.md): Frontend Architecture (Hand-built reusable component library, no bloated external UI kit)

### Related GE Docs
- [`GE-001`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-001-current-gameplay-architecture.md): Gameplay Architecture
- [`GE-003`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-003-gameplay-assistance-engine.md): Gameplay Assistance Engine (Hint state contract)

---

## 3. Core Component Specifications & Placeholders

### 3.1 Mission Card (`<MissionCard />`)
<!-- TODO: Document props: id, order, name, base_points, status ('locked' | 'unlocked' | 'completed'), isCurrent, progress summary -->

### 3.2 Conversation Panel (`<ConversationPanel />`)
<!-- TODO: Document props: messages: Message[], isGenerating: boolean, isCooldown: boolean, secondsLeft: number, onSendMessage: (msg: string) => void -->

### 3.3 Message Bubble (`<MessageBubble />`)
<!-- TODO: Document variants: 'user' (theme accent, right aligned), 'ai' (terminal glass, left aligned), 'system' (green/red feedback) -->

### 3.4 Intel Card & Intel Viewer (`<IntelCard />`, `<IntelViewer />`)
<!-- TODO: Document states: 'locked' (opaque with toast trigger), 'available' (interactive decrypt action), 'revealed' (expanded content with penalty tag) -->

### 3.5 Mission Controls & Cooldown (`<MissionControls />`)
<!-- TODO: Document input payload state, keydown handling, submit button with countdown timer and analyzing spinners -->

### 3.6 Toast Notification (`<Toast />`, `<ToastProvider />`)
- **Current Location**: [`components/ToastProvider.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/ToastProvider.tsx), [`components/Toast.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/Toast.tsx)
- **Signature**: `showToast(message: string, variant?: 'success' | 'error')`
<!-- TODO: Document stacking behavior, timeout auto-dismiss (3500ms), and entry/exit slide animations -->

### 3.7 Flag Submission Panel (`<FlagSubmissionPanel />`)
<!-- TODO: Document props: flag: string, isCompleted: boolean, isSubmitting: boolean, validationStatus: 'idle' | 'success' | 'error', onSubmit: () => void -->

### 3.8 Status Badges (`<StatusBadge />`)
- **Current Location**: [`lib/glass.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/glass.ts#L6-L15)
<!-- TODO: Document variants: live, locked, active, completed, draft, upcoming, admin, participant -->

### 3.9 Loading States & Skeletons (`<Skeleton />`, `<LoadingIndicator />`)
<!-- TODO: Document pulse animation tokens, card placeholder skeletons, and leaderboard shimmer patterns -->

---

## 4. Component Hierarchy Diagram

```
[ TierPage ]
  ├── [ Layout ]
  │     ├── [ Navbar ]
  │     └── [ InteractiveBackground ]
  ├── [ MissionBriefingHeader ]
  │     └── [ StatusBadge ]
  └── [ Grid: 2/3 + 1/3 ]
        ├── [ ConversationPanel ]
        │     ├── [ MessageBubble ] (xN)
        │     └── [ MissionControls ]
        └── [ TelemetrySidebar ]
              ├── [ FlagSubmissionPanel ]
              └── [ IntelAssistancePanel ]
                    └── [ IntelCard ] (xN)
```

---

## 5. Future Work & Implementation Roadmap

- [ ] Complete atomic refactoring of monolithic `TierPage.tsx` into modular components listed above.
- [ ] Implement strict TypeScript interface contracts for each presentational component.
- [ ] Add unit tests (`@testing-library/react`) for core components (`MessageBubble`, `IntelCard`, `FlagSubmissionPanel`).

---

## 6. TODO

- [ ] **TODO-GX-003-01**: Document accessibility props (`aria-label`, `aria-live`, `role`) for all interactive components.
- [ ] **TODO-GX-003-02**: Document error boundary wrapper specifications for sub-panels.
- [ ] **TODO-GX-003-03**: Create Storybook / component catalog for rapid visual testing.
