# GX-006: Animation & Motion Guidelines

- **Document Version**: 0.1.0 (Foundation Template)
- **Current Status**: Draft / Foundation Specification
- **Scope**: Motion Timing, Micro-Interactions, Transitions, Ambient Canvas Animations, and Reduced-Motion Standards for `frontend-v2`
- **Ownership**: Frontend Engineering & Motion Design
- **Primary Source Code**:
  - [`frontend-v2/src/lib/animations.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/animations.ts)
  - [`frontend-v2/src/lib/celebration.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/celebration.ts)
  - [`frontend-v2/src/components/InteractiveBackground.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/InteractiveBackground.tsx)

---

## 1. Purpose

This document provides the foundational motion design guidelines for `frontend-v2`. It outlines the timing curves, spring physics, hover states, entry/exit transitions, and performance budgets required to create a fluid, premium cyberpunk aesthetic without inducing cognitive overload or layout thrashing.

---

## 2. Dependencies & Context

### Dependencies
- **Framer Motion**: Primary declarative animation library (`framer-motion`).
- **Canvas-Confetti**: Canvas-rendered particle bursts on flag validation (`canvas-confetti`).
- **WebGL / Three.js / Canvas**: Ambient interactive backgrounds (`InteractiveBackground.tsx`, `Lanyard.tsx`).

### Related ADRs
- [`ADR-0010`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0010-frontend-architecture.md): Frontend Architecture

### Related GE Docs
- [`GE-001`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-001-current-gameplay-architecture.md): Gameplay Architecture
- [`GE-003`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-003-gameplay-assistance-engine.md): Gameplay Assistance Engine

---

## 3. Existing Animation Tokens (`animations.ts`)

```typescript
// Standard Framer Motion variants
export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.4 } },
};

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};
```

---

## 4. Placeholders & Specifications

### 4.1 Micro-Interactions & Hover Physics
<!-- TODO: Document hover scale (scale-102), border glow radiance transitions (300ms ease), and button tap feedback -->

### 4.2 Focus States & Ring Transitions
<!-- TODO: Document focus-visible glow animations and keyboard focus indicator transitions -->

### 4.3 Message Stream & Entry Animations
<!-- TODO: Document chat bubble entry animation (opacity: 0, y: 10, scale: 0.95 -> opacity: 1, y: 0, scale: 1) -->

### 4.4 Analyzing Pulse & Cooldown Timers
<!-- TODO: Document bouncing 3-dot typing indicator and pulsing circular pacing radar -->

### 4.5 Intel Decrypt & Card Reveal Motion
<!-- TODO: Document single-card height expansion motion (initial: { opacity: 0, height: 0 }, animate: { opacity: 1, height: 'auto' }) -->

### 4.6 Page Route Transitions
<!-- TODO: Document view transition rules between Dashboard, Tier Workspace, Leaderboard, and Profile -->

### 4.7 Ambient Background Canvas Animation
<!-- TODO: Document frame rate cap (60fps), GPU acceleration, and CPU offloading for canvas particles -->

### 4.8 Celebration & Victory Confetti
<!-- TODO: Document confetti burst geometry, particle count limits, and auto-cleanup lifecycle (`lib/celebration.ts`) -->

---

## 5. Motion Invariants & Performance Budget

1. **60 FPS Baseline**: Animations must never drop below 60fps on standard desktop and mobile devices.
2. **GPU Properties Only**: Animate `transform` (translate, scale) and `opacity` only; avoid animating layout properties (`width`, `margin`, `top`).
3. **Respect Reduced Motion**: Always respect `prefers-reduced-motion: reduce` by disabling non-essential motion.

---

## 6. Future Work & Implementation Roadmap

- [ ] Add global Framer Motion `ReducedMotion` wrapper.
- [ ] Profile GPU memory usage of WebGL / Canvas elements on lower-end hardware.
- [ ] Standardize spring configuration constants across the codebase (`stiffness`, `damping`, `mass`).

---

## 7. TODO

- [ ] **TODO-GX-006-01**: Document standardized cubic-bezier timing curves.
- [ ] **TODO-GX-006-02**: Formalize performance benchmarks for mobile WebGL rendering.
- [ ] **TODO-GX-006-03**: Create motion choreography timeline for Tier completion celebration.
