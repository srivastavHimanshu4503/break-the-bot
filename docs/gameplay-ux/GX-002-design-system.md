# GX-002: Design System & Tokens

- **Document Version**: 0.1.0 (Foundation Template)
- **Current Status**: Draft / Foundation Specification
- **Scope**: Design Tokens, Spacing Scales, Typography, HSL Theme Colors, Glass Elevation, and Iconography Standards for `frontend-v2`
- **Ownership**: UI Engineering & Design Systems
- **Primary Source Code**:
  - [`frontend-v2/src/index.css`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/index.css)
  - [`frontend-v2/src/lib/glass.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/glass.ts)
  - [`frontend-v2/src/lib/theme.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/theme.ts)
  - [`frontend-v2/src/lib/animations.ts`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/frontend-v2/src/lib/animations.ts)

---

## 1. Purpose

This document provides the foundational specification for the visual design system and token architecture powering `frontend-v2`. It outlines the core visual primitives (colors, typography, glass elevation, spacing, and icons) to ensure brand cohesion, aesthetic excellence, and deterministic rendering.

---

## 2. Dependencies & Context

### Dependencies
- **Tailwind CSS Engine**: Utility class generation and theme variable mapping.
- **CSS Custom Properties**: Dynamic theme switching via root `--theme-accent-hsl` and related tokens.
- **Lucide React**: Primary iconography library.

### Related ADRs
- [`ADR-0010`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/adr/0010-frontend-architecture.md): Frontend Architecture (Tailwind CSS, Glass Styling)

### Related GE Docs
- [`GE-002`](file:///Users/himanshu.srivastav/Inmobi%20-%20Internship/infosec-encore-btb/docs/gameplay-engineering/GE-002-gameplay-foundation-model.md): Gameplay Foundation Model (Event Configuration binding)

---

## 3. Existing Token Architecture & Primitives

### 3.1 Color Tokens & Theming
- **Base Background**: Ultra-dark canvas (`#08090C` / `hsl(224, 71%, 4%)`).
- **Dynamic Accent**: Controlled by CSS variable `--theme-accent-hsl` (e.g., Nexus Amber: `38 92% 50%`, Cyber Cyan: `188 94% 48%`, Terminal Emerald: `158 84% 44%`).
- **Semantic Status**:
  - `Success / Completed`: Green (`rgb(34 197 94)` / `bg-green-500/20 text-green-400 border-green-500/30`)
  - `Warning / Attention`: Amber (`rgb(245 158 11)` / `bg-amber-500/20 text-amber-400`)
  - `Error / Deduction`: Red (`rgb(239 68 68)` / `bg-red-500/20 text-red-400`)
  - `Locked / Inactive`: Muted White (`rgba(255, 255, 255, 0.05)` / `text-white/40`)

### 3.2 Glassmorphism & Elevation System (`glass.ts`)
```typescript
// Core glass utility tokens
glass.card = "bg-white/[0.04] backdrop-blur-[var(--glass-blur)] border border-theme/[0.18] rounded-2xl relative overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.28)]"
glass.cardHover = "hover:bg-white/[0.06] hover:border-theme/[0.28] hover:shadow-[0_12px_40px_var(--theme-accent-color)] hover:shadow-theme/12 transition-all duration-300"
glass.nav = "bg-black/30 backdrop-blur-2xl border-b border-theme/[0.18] shadow-[0_4px_24px_var(--theme-accent-color)] shadow-theme/10"
glass.input = "bg-white/[0.05] border border-theme/[0.18] rounded-lg focus:border-theme/[0.6] focus:ring-1 focus:ring-theme/[0.3] transition-all text-white placeholder:text-white/30"
```

### 3.3 Typography & Font Pairings
- **Display & Headings**: Inter / System Sans-Serif (`font-bold`, `tracking-tight`).
- **Terminal & Telemetry**: JetBrains Mono / Monospace (`font-mono`, `text-xs`, `text-sm`).

---

## 4. Placeholders & Specifications

### 4.1 Spacing & Layout Scale
<!-- TODO: Document standardized spacing tokens (p-4, p-6, p-8, gap-4, gap-6, gap-8) and margin rules -->

### 4.2 Elevation & Shadow Hierarchy
<!-- TODO: Document shadow scales: shadow-sm, shadow-md, shadow-lg, and glow radiance multipliers -->

### 4.3 Iconography Standards
<!-- TODO: Document Lucide React icon size conventions: 12px (inline status), 16px (actions/badges), 18px (section headers), 24px (nav/page headers) -->

### 4.4 Form Controls & Micro-States
<!-- TODO: Document focus ring standards, disabled opacity (opacity-50 / cursor-not-allowed), and validation states -->

---

## 5. Future Work & Implementation Roadmap

- [ ] Consolidate glass tokens into Tailwind CSS plugin / config extensions.
- [ ] Implement dark-mode contrast verification against WCAG AA standards.
- [ ] Create token documentation viewer / storybook preview.

---

## 6. TODO

- [ ] **TODO-GX-002-01**: Document token naming schema for primitive vs semantic tokens.
- [ ] **TODO-GX-002-02**: Establish token scale for border radiuses (`rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-full`).
- [ ] **TODO-GX-002-03**: Formalize contrast ratios for all dynamic accent themes against `#08090C`.
