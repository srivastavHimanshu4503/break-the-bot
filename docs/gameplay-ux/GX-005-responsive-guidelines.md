# GX-005: Responsive & Adaptive Layout Guidelines

- **Document Version**: 0.1.0 (Foundation Template)
- **Current Status**: Draft / Foundation Specification
- **Scope**: Viewport Breakpoints, Multi-Device Grid Adaptations, Mobile & Tablet Ergonomics, and Adaptive Touch Patterns for `frontend-v2`
- **Ownership**: Frontend Engineering & UI/UX Architecture
- **Primary Source Code**:
  - [`frontend-v2/src/pages/TierPage.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/TierPage.tsx)
  - [`frontend-v2/src/pages/DashboardPage.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/pages/DashboardPage.tsx)
  - [`frontend-v2/src/components/Layout.tsx`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/components/Layout.tsx)

---

## 1. Purpose

This document defines the responsive layout rules, viewport breakpoints, and adaptive patterns across Desktop, Tablet, and Mobile viewports. It ensures that the Break the Bot workspace maintains visual elegance, readability, and functional accessibility across all screen sizes.

---

## 2. Dependencies & Context

### Dependencies
- **Tailwind CSS Breakpoint Grid**: `sm` (640px), `md` (768px), `lg` (1024px), `xl` (1280px), `2xl` (1536px).
- **CSS Grid & Flexbox**: Fluid container scaling and dynamic reflow.

### Related ADRs
- [`ADR-0010`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0010-frontend-architecture.md): Frontend Architecture

### Related GE Docs
- [`GE-001`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-001-current-gameplay-architecture.md): Current Gameplay Architecture

---

## 3. Viewport Breakpoint Standards

| Target Viewport | Breakpoint Range | Primary Layout Pattern |
| :--- | :--- | :--- |
| **Desktop (Large)** | $\ge 1280\text{px}$ (`xl`) | 3-column asymmetric grid (`col-span-2` Chat + `col-span-1` Telemetry Sidebar) |
| **Desktop (Standard)** | $1024\text{px} - 1279\text{px}$ (`lg`) | 3-column asymmetric grid with compact padding |
| **Tablet (Landscape / Portrait)** | $768\text{px} - 1023\text{px}$ (`md`) | 2-column or stacked layout with full-width chat and side-by-side telemetry |
| **Mobile (Handheld)** | $< 768\text{px}$ (`base` / `sm`) | Single-column vertical stack with full-width controls and tap-friendly targets |

---

## 4. Placeholders & Specifications

### 4.1 Desktop Workspace Layout ($\ge 1024\text{px}$)
<!-- TODO: Document full 2/3 chat + 1/3 sidebar structure, fixed 520px viewport, and floating telemetry -->

### 4.2 Tablet Workspace Reflow ($768\text{px} - 1023\text{px}$)
<!-- TODO: Document header reflow, chat height adaptation, and sidebar repositioning below or alongside chat -->

### 4.3 Mobile Viewport Reflow ($< 768\text{px}$)
<!-- TODO: Document vertical stacking order: Briefing Banner -> Chat Console -> Flag Submission -> Intel Cards -->

### 4.4 Touch Targets & Form Ergonomics on Mobile
<!-- TODO: Document minimum 44x44px touch target guidelines, mobile virtual keyboard avoidance, and sticky send controls -->

### 4.5 Navigation & Header Collapse Patterns
<!-- TODO: Document mobile drawer / hamburger navigation menu behavior vs full desktop navbar -->

---

## 5. Future Work & Implementation Roadmap

- [ ] Implement virtual keyboard offset handling for mobile chat input.
- [ ] Add touch swipe gestures for navigating between tiers on mobile.
- [ ] Test and optimize tablet split-view orientations.

---

## 6. TODO

- [ ] **TODO-GX-005-01**: Define max-height constraints for conversation feed on small mobile screens ($\le 667\text{px}$).
- [ ] **TODO-GX-005-02**: Audit touch target sizes for Intel decrypt buttons and flag submit triggers.
- [ ] **TODO-GX-005-03**: Create responsive layout visual diagrams for all 4 standard breakpoints.
