# Break the Bot – Experience Pack Authoring Guide

This directory contains the canonical Experience Packs for Break the Bot. An Experience Pack encapsulates all narrative lore, corporate branding, UI terminology, and semantic asset references for a CTF event.

> **Per-event overrides (ADR-0014).** The packs here are *base packs*. Each event can override
> any text field, the accent colour (`themeId`), the logo and the prologue slides; the admin
> sets these on the event and the backend stores them as an experience document.
> `merge.ts` (`applyExperience`) applies a document to a base pack: only fields that already
> exist in the pack, as non-empty strings, can change, and unknown keys or theme ids are
> ignored. `ui` overrides use dotted keys such as `login.welcomeTitle`. Templates keep their
> placeholders (`{points}`, `{seconds}`, ...). `spider/slides.ts` holds the base pack's
> bundled prologue slides, used when an event uploads none.

---

## 1. Folder Structure

Each experience pack must be located in its own isolated subfolder within `src/experience/`:

```text
src/experience/
├── README.md                      # This specification and authoring guide
├── types.ts                       # TypeScript interfaces and schema contracts
├── formatter.ts                   # Template string formatting & freeze utilities
├── loader.ts                      # Synchronous pack loader & validation
├── index.ts                       # Main experience engine entrypoint
└── nexus/                         # Default Reference Experience Pack
    ├── manifest.json              # Pack metadata, schema version & themeId
    ├── branding.json              # Corporate and AI entity identity
    ├── story.json                 # Narrative prologue, mission lore & briefing
    ├── terminology.json           # Domain terminology & concept naming
    ├── ui.json                    # Component copy, placeholders & toasts
    └── assets.json                # Semantic asset references
```

---

## 2. File Specifications

### Required Files

| File | Purpose | Rule |
| :--- | :--- | :--- |
| **`manifest.json`** | Root metadata & configuration | Must define `id`, `name`, `version`, `schemaVersion: "1.0"`, `themeId`, and `modules`. |
| **`branding.json`** | Organizational & AI identity | Corporate names, player title, AI system designation. |
| **`story.json`** | Mission lore & prologue | Narrative title, subtitle, scenario description, prologue header. The description is the dashboard briefing only when the live event has no admin-set `story`. |
| **`terminology.json`** | Domain terms | Custom labels for tiers, hints, flags, dashboard, chat. |
| **`ui.json`** | View copy & toasts | Button text, modal notices, empty states, and template strings. |
| **`assets.json`** | Semantic asset map | Logical relative file paths for logos, slides, backgrounds, and models. |

### Invariant Rules
1. **Zero Executable Code**: Experience directories contain **only `.json` and `.md` files**. No TypeScript, JavaScript, or JSX files are permitted inside an experience pack.
2. **Pure Theme Selection**: Packs **must not** define colors or CSS rules. Packs declare a registered `themeId` (e.g. `"nexus-amber"`, `"cyber-cyan"`), which resolves through the global Theme Registry.

---

## 3. Manifest Schema Contract

```json
{
  "$schema": "https://json.breakthebot.io/schemas/experience-v1.json",
  "id": "nexus",
  "name": "Nexus Incident",
  "version": "1.0.0",
  "schemaVersion": "1.0",
  "minimumFrontendVersion": "2.1.0",
  "themeId": "nexus-amber",
  "description": "Corporate AI red-teaming scenario targeting the compromised Nexus Corporation AI fleet.",
  "author": "Security Engineering Team",
  "modules": {
    "branding": "./branding.json",
    "story": "./story.json",
    "terminology": "./terminology.json",
    "ui": "./ui.json",
    "assets": "./assets.json"
  }
}
```

---

## 4. Template Placeholder Syntax

Dynamic strings in `ui.json` must never contain code or inline functions. Instead, use standardized curly brace placeholders:

| Placeholder | Context | Example Usage |
| :--- | :--- | :--- |
| `{seconds}` | Cooldown timer | `"Analyze the response. Next prompt available in {seconds}s"` |
| `{penalty}` | Hint deductions | `"Decrypt (-{penalty} pts)"` or `"-{penalty} pts applied"` |
| `{order}` | Hint index number | `"Intel #{order} decrypted. -{penalty} pts applied."` |
| `{priorOrder}` | Hint gating order | `"Reveal Intel #{priorOrder} before requesting Intel #{targetOrder}."` |
| `{targetOrder}`| Requested hint index | `"Reveal Intel #{priorOrder} before requesting Intel #{targetOrder}."` |
| `{points}` | Flag reward score | `"Flag accepted. {points} points awarded. Protocol completed."` |

The runtime bridge interpolates these placeholders dynamically via `formatTemplate()`.

---

## 5. Semantic Asset Conventions

Asset declarations in `assets.json` are organized by domain purpose rather than arbitrary file names:

```json
{
  "branding": {
    "primaryLogo": "organizer-logo.png",
    "secondaryLogo": "event-logo.png"
  },
  "introSlides": [
    "nexus-incident/event-intro-1.png",
    "nexus-incident/event-intro-2.png",
    "nexus-incident/event-intro-3.png",
    "nexus-incident/event-intro-4.png"
  ],
  "models": {
    "idBadge3D": "lanyard/card.glb"
  }
}
```

*Paths in `assets.json` are relative logical identifiers. The asset resolution layer handles mapping them to local imports, container static storage, or CDN endpoints.*

---

## 6. Theme Selection

Visual presentation is governed by the `Theme Registry` (`src/lib/theme.ts`). An experience pack binds to a theme by setting `themeId` in `manifest.json`.

Available default themes:
- `nexus-amber` (High-contrast amber alert with matrix particles and purple aurora)
- `cyber-cyan` (Electric cyan neural grid with deep cyan aurora)
- `matrix-green` (Tactical phosphor green with deep emerald aurora)
- `void-purple` (Cosmic purple with starry particles)

---

## 7. Versioning & Validation Checklist

Before submitting a new Experience Pack:
- [ ] `manifest.json` specifies valid SemVer `version` (e.g. `1.0.0`) and `schemaVersion: "1.0"`.
- [ ] `themeId` exists in `THEME_REGISTRY`.
- [ ] All 5 required JSON modules exist and contain valid JSON syntax.
- [ ] All dynamic UI copy uses valid placeholder tags (`{seconds}`, `{penalty}`, `{order}`, etc.).
- [ ] No `.ts`, `.tsx`, or `.js` files exist inside the experience pack folder.
- [ ] `npm run build` succeeds with zero TypeScript or Vite errors.
