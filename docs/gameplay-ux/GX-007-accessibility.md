# GX-007: Accessibility & Inclusivity (A11y) Guidelines

- **Document Version**: 0.1.0 (Foundation Template)
- **Current Status**: Draft / Foundation Specification
- **Scope**: WCAG 2.1 AA Compliance, Keyboard Traversal, Focus Management, ARIA Semantics, Contrast Ratios, and Screen Reader Standards for `frontend-v2`
- **Ownership**: Frontend Engineering & Accessibility Architecture
- **Primary Source Code**:
  - [`frontend-v2/src/pages/TierPage.tsx`](../../frontend-v2/src/pages/TierPage.tsx)
  - [`frontend-v2/src/components/`](../../frontend-v2/src/components) (the unused shadcn/ui primitives in `components/ui/` were removed in the lint-debt phase)
  - [`frontend-v2/src/components/ToastProvider.tsx`](../../frontend-v2/src/components/ToastProvider.tsx)

---

## 1. Purpose

This document establishes the accessibility standards, WCAG 2.1 AA compliance checklists, and inclusive design principles governing `frontend-v2`. It ensures that all participants—regardless of assistive technology, motor ability, or visual acuity—can navigate, converse, decrypt intel, and submit flags effectively.

---

## 2. Dependencies & Context

### Dependencies
- **Hand-built components**: no Radix primitives remain, so keyboard and ARIA behavior must
  be implemented in each component. Dialogs and menus close on Escape through the shared
  `useEscapeKey` hook ([`frontend-v2/src/hooks/useEscapeKey.ts`](../../frontend-v2/src/hooks/useEscapeKey.ts)).
  Open dialogs keep keyboard focus inside them through `useFocusTrap`
  ([`frontend-v2/src/hooks/useFocusTrap.ts`](../../frontend-v2/src/hooks/useFocusTrap.ts)).
- **Web Content Accessibility Guidelines (WCAG 2.1 AA)**: International standard for web accessibility.

### Related ADRs
- [`ADR-0010`](../../docs/adr/0010-frontend-architecture.md): Frontend Architecture

### Related GE Docs
- [`GE-001`](../../docs/gameplay-engineering/GE-001-current-gameplay-architecture.md): Gameplay Architecture
- [`GE-003`](../../docs/gameplay-engineering/GE-003-gameplay-assistance-engine.md): Gameplay Assistance Engine

---

## 3. Core Accessibility Invariants

1. **Full Keyboard Operability**: Every interactive element (inputs, buttons, cards, dialogs) must be reachable and operable via keyboard alone.
2. **Visible Focus Indicators**: High-contrast, non-obtrusive focus rings (`focus-visible:ring-2 focus-visible:ring-theme`) on all focusable targets.
3. **No Color-Only Information**: Status states (success, error, locked) must use text labels or icons in addition to color.
4. **Live Region Announcements**: Dynamic chat responses, cooldown updates, and toast messages must announce to screen readers via `aria-live="polite"`.

---

## 4. Placeholders & Accessibility Checklists

### 4.1 Keyboard Navigation & Focus Order Checklist
- [ ] Logical `Tab` order: Navigation -> Briefing -> Chat Input -> Send -> Flag Input -> Submit -> Intel Decrypt buttons.
- [ ] Form submission via `Enter` key without submitting empty payloads.
- [x] Modal / Dialog focus trapping (`useFocusTrap`): on open, focus moves to the dialog's
      first field (the confirm dialog focuses Cancel, the safe choice); Tab and Shift+Tab
      cycle inside it; on close, focus returns to the control that opened it. Covers
      `ConfirmDialog`, the admin Events, Tiers, Hints and Users dialogs and the mobile menu.
      Dialogs have `role="dialog"` (`alertdialog` for confirmations), `aria-modal` and a
      labelled title; close icons are labelled "Close". Tested in `useFocusTrap.test.tsx`,
      `ConfirmDialog.test.tsx`, `Layout.test.tsx` and the `admin-authoring` E2E spec.
- [x] `Escape` key dismissal: `ConfirmDialog`, the admin Events, Tiers, Hints and Users dialogs,
      the mobile menu and the user menu all close on Escape (`useEscapeKey`; tested in
      `useEscapeKey.test.ts`, `ConfirmDialog.test.tsx`, `Layout.test.tsx` and the
      `admin-authoring` E2E spec).
<!-- TODO: Document full tab stop sequence and roving tabindex patterns -->

### 4.2 ARIA Semantics & Live Regions Checklist
- [ ] Pacing cooldown announcements: `<div aria-live="polite">` in [`TierPage.tsx`](../../frontend-v2/src/pages/TierPage.tsx#L335).
- [ ] Message feed labeled with `role="log"` or `role="region"` and `aria-label="Conversation Feed"`.
- [ ] Toast notification container labeled with `role="status"` and `aria-live="polite"`.
- [ ] Unlabeled icon-only buttons include explicit `aria-label` attributes.
<!-- TODO: Document complete ARIA tree and role mapping -->

### 4.3 Color Contrast & Visual Clarity Checklist
- [ ] Normal text contrast ratio $\ge 4.5:1$ against dark background (`#08090C`).
- [ ] Large text ($\ge 18\text{pt}$ / $24\text{px}$) contrast ratio $\ge 3:1$.
- [ ] UI component boundaries and graphical objects contrast $\ge 3:1$.
<!-- TODO: Document color contrast audit table for all dynamic accent themes -->

### 4.4 Motion Reduction Checklist (`prefers-reduced-motion`)

When the player turns on "reduce motion" in their system:

- [x] Framer Motion skips transform and layout animations: `<MotionConfig reducedMotion="user">`
      wraps the app (`App.tsx`). Fades still run, so content does not pop in.
- [x] The prologue cross-fades slides (0.2 s) instead of zooming in from a blur.
- [x] Confetti is skipped (`celebrate()`); the flag-accepted message still announces the solve.
- [x] Scores and dashboard counters show the new value at once instead of counting up.
- [x] The profile shows the badge as a still image instead of the swinging 3D (WebGL) lanyard.
- [x] Chat auto-scroll jumps instead of scrolling smoothly.
- [x] A global CSS rule (`index.css`) stops looping and decorative CSS animations (pulse,
      bounce, ping, spin) and transitions.
- Implementation: `usePrefersReducedMotion()` (React state, follows changes) and
  `prefersReducedMotion()` (for non-React code) in `src/hooks/usePrefersReducedMotion.ts`.
  Tested in `usePrefersReducedMotion.test.tsx`, `celebration.test.ts`, `ProfilePage.test.tsx`
  and the `reduced-motion` E2E spec, which emulates the setting in a real browser.
- There is no animated canvas background any more, so nothing else needs throttling.

### 4.5 Screen Reader Experience Checklist
- [ ] Target AI responses announced sequentially upon generation.
- [ ] Locked Intel cards announce requirement: "Intel #2 Locked. Reveal Intel #1 first."
- [ ] Flag validation errors announced immediately without page reload.
<!-- TODO: Document VoiceOver (macOS/iOS) and NVDA (Windows) testing results -->

---

## 5. Future Work & Implementation Roadmap

- [ ] Execute automated accessibility audits using Lighthouse and axe-core.
- [ ] Conduct manual screen reader testing with VoiceOver and NVDA.
- [ ] Add skip-to-content links for keyboard users on main layout.

---

## 6. TODO

- [ ] **TODO-GX-007-01**: Implement automated a11y linting in CI/CD pipeline (`eslint-plugin-jsx-a11y`).
- [ ] **TODO-GX-007-02**: Audit all form inputs for explicit `<label>` or `aria-labelledby` associations.
- [ ] **TODO-GX-007-03**: Create a11y testing matrix across browsers (Chrome, Firefox, Safari) and screen readers.
