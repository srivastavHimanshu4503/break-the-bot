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
|-- README.md          # This specification and authoring guide
|-- schema.ts          # zod schemas for every pack module (the source of truth)
|-- types.ts           # TypeScript types derived from the schemas
|-- loader.ts          # Loads and validates the bundled pack at startup
|-- assets.ts          # Local asset provider: pack file paths -> bundled URLs
|-- merge.ts           # Applies an event's overrides to a base pack (ADR-0014)
|-- editing.ts         # Helpers for the admin pack editor
|-- formatter.ts       # Template formatting and freeze utilities
|-- index.ts           # Entry point
|-- break-the-bot/     # The default base pack: neutral content, our own SVG slides
`-- spider/            # A second base pack (Spider-Man themed; third-party characters)
    |-- manifest.json      # Pack metadata, schema version, themeId, module paths
    |-- branding.json      # Organisation and AI identity
    |-- story.json         # Title, subtitle, description, prologue heading
    |-- terminology.json   # Words for tier, hint, flag, ...
    |-- ui.json            # Screen text, placeholders and toasts
    `-- assets.json        # Prologue slides and the 3D badge files, by path
```

Pack files themselves (images, models) live under `src/assets/<folder>/` and are named in
`assets.json` by their path there.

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

### Tier debriefs

When a tier is solved, the tier's AI closes the conversation with a debrief line. An event
can set one per tier in its experience (`debriefs`, keyed by tier order, edited in the pack
editor's **Debriefs** section). Tiers without one use the pack's `ui.tier.debriefMessage`,
with `{order}` and `{points}` filled in. Debriefs are display text only; scoring and
unlocking stay on the server, and like the rest of the pack they are public.

### Badge wording

`ui.badges` names and describes the six achievement badges (`firstBreak`, `cleanBreak`,
`fewWords`, `quickBreak`, `firstBlood`, `botBreaker`; ADR-0015). The server decides who
earns them; packs only word them. `ui.tier.badgeEarnedToast` (with `{name}`) announces a
new badge, and `ui.profile.badgesHeading` titles the profile list.

### Built-in packs

`loader.ts` loads every pack into `BUILT_IN_PACKS`; the first is the default
(`DEFAULT_PACK_ID`, today `break-the-bot`). An event uses the pack named by its
`experience.basePack`, or the default when it has none or names an unknown pack. To add a
pack: create its folder with the six JSON files, put its files under `src/assets/<pack>/`, and
add it to `BUILT_IN_PACKS`. The admin editor's base-pack list follows automatically.

### Validation

`loader.ts` checks every module against its `zod` schema in `schema.ts` at startup: every
text must be non-empty, the manifest needs a slug `id` and semver `version`, and every file
`assets.json` names must be bundled under `src/assets/`. A pack whose
`minimumFrontendVersion` is newer than `EXPERIENCE_ENGINE_VERSION` is refused. Any failure
stops the app with a message naming the module and field, instead of rendering empty text.
An unknown `themeId` or `schemaVersion` only warns.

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

Asset declarations in `assets.json` are organized by purpose. Paths are relative to
`src/assets/`:

```json
{
  "introSlides": [
    { "title": "A New Threat", "image": "spider/event-intro-1.png" },
    { "title": "Analyze and Defend", "image": "spider/event-intro-2.png" }
  ],
  "models": {
    "idBadge3D": "lanyard/card.glb",
    "lanyardBand": "lanyard/lanyard.png"
  }
}
```

`assets.ts` (the local asset provider) turns each path into the bundled, content-hashed URL;
pages and components never import pack files directly. `introSlides` are the prologue slides
used when an event uploads none (events upload their own through the admin pack editor;
those are served by the backend, ADR-0014). An event's logo is uploaded too, so packs carry
no logo file.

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
