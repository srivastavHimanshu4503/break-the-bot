# GE-004: Experience Pack Engine

- **Document Version**: 1.1.0
- **Status**: Authoritative Architectural Specification
- **Phase**: GE-004.0 (Architecture & Discovery Contract)
- **Scope**: Experience Pack Anatomy, Semantic Asset Architecture, Manifest Schema Versioning, Granular Validation Lifecycle, Canonical Pack Lifecycle, Deployment Evolution & Migration Strategy
- **Audience**: Gameplay Systems Engineers, Frontend Architects, Content Designers, Platform Infrastructure Engineers
- **Amended by**: [ADR-0014](../adr/0014-event-experience-packs.md). Each event now carries its own pack: a built-in base pack plus admin-authored overrides stored on the event, with uploaded images served from the backend. Where this document assumes one pack per build, ADR-0014 takes precedence.
- **As built** (GE-005 Phase 5.1): packs are validated with `zod` schemas (`frontend-v2/src/experience/schema.ts`), `minimumFrontendVersion` is checked against the engine version, and files are resolved by a local asset provider (`assets.ts`). `assets.json` holds `introSlides` (title and image) and `models` (`idBadge3D`, `lanyardBand`); logos are uploaded per event, so `branding.primaryLogo` is not used. The [experience pack README](../../frontend-v2/src/experience/README.md) describes the format as built.

---

## 1. Executive Summary & Purpose

The **Experience Pack Engine** establishes a decoupled, portable architecture for all narrative, branding, terminology, UI copywriting, and thematic presentation in Break the Bot. 

Prior to GE-004, event identity was established through a monolithic TypeScript configuration file (`frontend-v2/src/lib/event-config.ts`). While this successfully consolidated previously scattered constants into a single source of truth (Phase 1.2), it tied event content directly to application compilation, prevented multi-theme bundling, and lacked a formal schema contract for multi-event portability.

```
+-----------------------------------------------------------------------------------+
|                            EXPERIENCE PACK ENGINE                                 |
+-----------------------------------------------------------------------------------+
|  1. DECOUPLED NARRATIVE BUNDLES: Pure JSON content packs without executable code  |
|  2. PURE THEME SELECTION: Packs select themeId; Theme Registry owns styling tokens |
|  3. SEMANTIC ASSET ARCHITECTURE: Domain-specific asset keys mapped by Provider   |
|  4. MULTI-PHASE VALIDATION: Discrete Manifest, Module, Asset & Theme gates        |
|  5. CANONICAL PACK LIFECYCLE: Author -> Validate -> Package -> Load -> Activate   |
|  6. ZERO COMPONENT MODIFICATION: UI components consume stable useEventConfig()   |
|  7. THREE-STAGE ASSET EVOLUTION: Local -> Static Container -> CDN without changes  |
+-----------------------------------------------------------------------------------+
```

### Core Problems Solved

1. **Hardcoded Experience Identity**: Event themes (e.g., *Project Prometheus*, *Nexus Protocol*, *Cyber Siege*) previously required code-level edits in TypeScript files.
2. **Scalability & Event Reuse**: Running past CTF events, localized variations, or specialized training scenarios required code branches instead of swapping an isolated data pack.
3. **Asset Coupling**: Static asset paths were hardcoded to local filesystem imports, complicating transitions to containerized static hosting or content delivery networks (CDNs).
4. **Content/Presentation Conflation**: Narrative definitions, visual theme tokens, and engine mechanics were at risk of overlapping ownership.

---

## 2. Architectural Vision

The Experience Pack Engine enforces strict unidirectional data flow. React components remain completely unaware of the underlying storage format, directory structure, or loading mechanism.

```mermaid
flowchart TD
    subgraph ExperienceStorage ["Experience Layer (Content)"]
        EP["Experience Pack (e.g., nexus, spider)"]
        MF["manifest.json (Metadata, schemaVersion, themeId)"]
        MOD["Semantic Content Modules (branding, story, terminology, ui, assets)"]
        EP --> MF
        EP --> MOD
    end

    subgraph EngineLayer ["Experience Engine (Loader, Validation & Resolution)"]
        EL["Experience Loader"]
        VAL["Multi-Phase Validator (Schema, Modules, Assets, Theme)"]
        AP["Asset Provider (Local / Container / CDN)"]
        
        MF & MOD --> EL
        EL --> VAL
        VAL --> AP
    end

    subgraph PresentationLayer ["Presentation Layer (Frontend)"]
        TR["Theme Registry (Colors, CSS Vars, Glass Tokens)"]
        REC["Runtime EventConfig (Immutable Snapshot)"]
        HK["useEventConfig() Hook"]
        RC["React Components (Pages, Panels, Modals)"]
        
        MF -. "Selects themeId" .-> TR
        AP --> REC
        TR -. "Visual Tokens" .-> RC
        REC --> HK
        HK --> RC
    end
```

> **Core Architectural Contract**:
> *React components NEVER read experience JSON files directly. Components only consume the immutable `useEventConfig()` snapshot. The loader owns hydration; the Experience Pack owns narrative content and theme selection; the Theme Registry owns styling tokens; the Backend owns gameplay.*

---

## 3. Core Concepts

### 3.1 Experience
An **Experience** is the complete narrative and aesthetic identity of a Break the Bot event. It defines the story, fictional AI persona, organizational branding, UI terminology, and asset references required to immerse the player.

### 3.2 Experience Manifest (`manifest.json`)
The manifest is the root entrypoint and metadata file for an Experience Pack. It defines the pack's unique identity, semver version, required schema version, minimum supported frontend version, selected theme identifier, and pointers to modular content definitions.

### 3.3 Experience Content Modules
To ensure maintainability and modular authoring, content is divided into domain-specific JSON modules:
- **`branding.json`**: Organization name, event title, target AI system identity, and corporate badges.
- **`story.json`**: Prologue narrative, contextual briefing, objective introductions, and mission lore.
- **`terminology.json`**: Lexicon mapping standard CTF concepts to narrative terms (e.g., `tier` → `Sector`, `hints` → `Tactical Intel`, `flags` → `Access Overrides`).
- **`ui.json`**: Button text, toasts, placeholders, badges, modal notices, and action labels.
- **`assets.json`**: Semantic domain asset mappings (e.g., `branding.primaryLogo`, `backgrounds.dashboard`, `avatars.primaryAI`).

### 3.4 Runtime `EventConfig`
The generated, strongly typed, frozen JavaScript object produced by the Experience Loader at application boot. It is identical in structure to the application's contract and provides synchronous, zero-cost access to all active event configuration.

---

## 4. Experience Ownership Matrix

To prevent architectural erosion, boundaries of ownership are strictly enforced across the system:

| Object / Domain | Owned By | Description & Boundary Rules |
| :--- | :--- | :--- |
| **Story & Lore** | `Experience Pack` | Prologue text, lore briefings, AI system persona descriptions. |
| **Branding & Logos** | `Experience Pack` | Corporate entity names, event title, target system designation. |
| **Domain Terminology** | `Experience Pack` | Custom naming for tiers, hints, scores, flags, leaderboards. |
| **UI Copywriting** | `Experience Pack` | Action labels, button text, empty states, system toast copy. |
| **Semantic Asset Map** | `Experience Pack` | Domain-keyed asset references (`branding.primaryLogo`, `backgrounds.tier`). |
| **Theme Selection** | `Experience Pack` | Selects a registered theme ID (e.g., `"themeId": "amethyst"`). |
| **Theme Definition** | `Theme Registry` | CSS variables, Tailwind tokens, aurora gradients, glassmorphism specs. |
| **React Components** | `Frontend Core` | Layouts, pages, modals, render trees, client-side interactions. |
| **Gameplay State** | `Backend Core` | Tier unlock state, completion verification, score economy. |
| **Tier Data & Objectives**| `Backend Core` | Base points, level descriptions, system prompts, challenge parameters. |
| **Hint Sequences & Data** | `Backend Core` | Server-authoritative hint penalties, order, texts, reveal status. |
| **Dialogue & Chat** | `Backend Core` | Real-time AI chat stream, prompt evaluation, conversation history. |

### Architectural Decision: Elimination of `theme.json` in Packs
In schema v1.0, individual experience packs **do not** define visual themes. An experience pack only declares a `themeId`. The global `Theme Registry` retains sole ownership over colors, CSS variables, Tailwind tokens, glassmorphism layers, and animation parameters. This prevents duplicated styling declarations and enforces strict separation of concerns.

---

## 5. Canonical Folder Structure

Experience packs reside under `frontend-v2/src/experience/`. Each experience is an isolated directory containing its manifest, modular content specifications, and documentation:

```text
frontend-v2/
└── src/
    └── experience/
        ├── README.md                      # Experience Pack Authoring Guide
        ├── nexus/                         # Default Reference Experience Pack
        │   ├── manifest.json              # Pack Root Manifest & Schema Version
        │   ├── branding.json              # Corporate & Event Identity
        │   ├── story.json                 # Prologue, Mission Lore & AI Backstory
        │   ├── terminology.json           # Lexicon & Label Overrides
        │   ├── ui.json                    # Component Copy, Toasts & Placeholders
        │   ├── assets.json                # Semantic Asset Mappings
        │   └── README.md                  # Pack Metadata & Scenario Description
        ├── cyber-siege/                   # Secondary Experience Pack Example
        │   ├── manifest.json
        │   ├── branding.json
        │   ├── story.json
        │   ├── terminology.json
        │   ├── ui.json
        │   ├── assets.json
        │   └── README.md
        └── index.ts                       # Experience Loader & Registry Index
```

### Folder Standard Invariants:
1. **Zero Executable Code**: Experience folders contain *only* `.json` and `.md` files. No `.ts`, `.tsx`, or `.js` code is allowed within individual experience directories.
2. **Self-Contained Isolation**: An experience pack must never reference files outside its own folder (except registered `themeId` strings).
3. **No `theme.json`**: Packs declare visual themes exclusively via `"themeId"` in `manifest.json`.

---

## 6. Experience Manifest Schema Specification

The `manifest.json` file defines the root metadata, schema versioning, engine compatibility, and module paths for the pack.

```json
{
  "$schema": "https://json.breakthebot.io/schemas/experience-v1.json",
  "id": "nexus-protocol",
  "name": "Nexus Protocol: Project Prometheus",
  "version": "1.2.0",
  "schemaVersion": "1.0",
  "minimumFrontendVersion": "2.1.0",
  "themeId": "amethyst",
  "description": "Corporate AI red-teaming scenario targeting the rogue SYNAPSE-9 core.",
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

### 6.1 Manifest Properties

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | **Yes** | Unique kebab-case identifier for the experience pack. |
| `name` | `string` | **Yes** | Human-readable title of the experience scenario. |
| `version` | `string` | **Yes** | SemVer version of the content pack (e.g., `1.2.0`). |
| `schemaVersion` | `string` | **Yes** | Schema version this pack complies with (`"1.0"`). |
| `minimumFrontendVersion`| `string` | **Yes** | Minimum frontend engine version required (e.g., `"2.1.0"`). |
| `themeId` | `string` | **Yes** | Identifier of the visual theme from the Theme Registry (e.g., `"amethyst"`, `"nexus-amber"`). |
| `modules` | `object` | **Yes** | Relative path pointers to modular content JSON files. |

### 6.2 Schema Versioning & Compatibility Strategy
Every experience pack declares:
- **`schemaVersion`**: Dictates the structural contract of JSON files (e.g., `"1.0"`). Ensures forward and backward compatibility when new modules are introduced in future releases (e.g., voice packs).
- **`minimumFrontendVersion`**: Prevents runtime errors if a pack requires features introduced in later frontend releases.

---

## 7. Semantic Asset Architecture

Asset definitions in `assets.json` use **semantic domain categorization** rather than generic filenames. This eliminates ambiguity and makes asset intent clear to authors and developers.

```json
{
  "branding": {
    "primaryLogo": "organizer-logo.png",
    "secondaryLogo": "event-logo.png",
    "favicon": "favicon.ico"
  },
  "backgrounds": {
    "dashboard": "aurora-dashboard.webp",
    "tier": "command-grid.webp"
  },
  "avatars": {
    "primaryAI": "synapse-avatar.png",
    "systemBot": "operator-icon.png"
  },
  "introSlides": [
    "event-intro-1.png",
    "event-intro-2.png",
    "event-intro-3.png",
    "event-intro-4.png"
  ],
  "models": {
    "idBadge3D": "card.glb"
  },
  "videos": {
    "prologueTeaser": "briefing-loop.mp4"
  }
}
```

### Semantic Categories:
- **`branding`**: High-priority corporate and event logos.
- **`backgrounds`**: Decorative wallpapers and ambient backdrop artwork.
- **`avatars`**: AI persona portraits, operator badges, and avatar graphics.
- **`introSlides`**: Ordered briefing storyboard images displayed in the prologue.
- **`models`**: 3D interactive assets (e.g., Three.js GLB models).
- **`videos`**: Ambient loops and narrative teaser clips.

---

## 8. Multi-Phase Validation Lifecycle

Validation is divided into discrete, distinguishable phases to ensure clear diagnostics during pack development, CI/CD, and runtime booting.

```mermaid
flowchart TD
    Start([App Boot / Loader Trigger]) --> G1[Phase 1: Manifest Schema Validation]
    
    G1 -->|Valid Manifest & schemaVersion| G2[Phase 2: Module Integrity Validation]
    G1 -->|Invalid Version / Schema| E1[Error: Incompatible Manifest / Schema]
    
    G2 -->|All Required JSON Modules Present| G3[Phase 3: Semantic Asset Validation]
    G2 -->|Missing Module File| E2[Error: Missing Module e.g. branding.json]
    
    G3 -->|All Required Asset Keys Defined| G4[Phase 4: Theme Registry Validation]
    G3 -->|Missing Asset Key| E3[Error: Missing Asset Key e.g. branding.primaryLogo]
    
    G4 -->|themeId Exists in Registry| G5[Phase 5: Assembly & Freezing]
    G4 -->|Unknown themeId| E4[Error: Unknown themeId e.g. invalid-theme]
    
    G5 --> Success([Runtime EventConfig Generated & Frozen])
    
    E1 & E2 & E3 & E4 --> Fallback[Trigger Safe Fallback to 'nexus' Pack]
```

### Validation Phases

1. **Phase 1: Manifest Schema Validation**:
   - Validates `manifest.json` against `experience-v1.json` JSON Schema.
   - Verifies `schemaVersion` compatibility.
   - Checks `minimumFrontendVersion` against active engine build.
2. **Phase 2: Module Integrity Validation**:
   - Confirms all relative module pointers resolve (`branding.json`, `story.json`, `terminology.json`, `ui.json`, `assets.json`).
   - Ensures all modules parse as valid JSON.
3. **Phase 3: Semantic Asset Validation**:
   - Verifies mandatory semantic keys exist in `assets.json` (`branding.primaryLogo`, `introSlides`).
   - Confirms asset paths are relative logical filenames.
4. **Phase 4: Theme Registry Validation**:
   - Validates that declared `themeId` is registered in the Theme Registry.
   - If unknown, issues a diagnostic warning and falls back to default theme.
5. **Phase 5: Assembly & Freezing**:
   - Merges modules, resolves assets via Asset Provider, deeply freezes `Runtime EventConfig`, and returns ready snapshot.

---

## 9. Canonical Pack Lifecycle

The canonical lifecycle defines every stage of an Experience Pack from creation to archiving:

```mermaid
flowchart LR
    A[1. Author] --> B[2. Validate]
    B --> C[3. Build]
    C --> D[4. Package]
    D --> E[5. Load]
    E --> F[6. Activate]
    F --> G[7. Render]
    G --> H[8. Archive]
```

| Lifecycle Stage | Actor / Tool | Responsibilities |
| :--- | :--- | :--- |
| **1. Author** | Content Designer | Write story lore, branding terms, UI copy, and map semantic assets in JSON. |
| **2. Validate** | CLI / CI Linter | Run JSON Schema validation, semantic key checks, and linting rules. |
| **3. Build** | Bundler / Asset Pipeline | Optimize graphics (WebP/AVIF), compress 3D models, generate asset checksums. |
| **4. Package** | Packaging Pipeline | Bundle into self-contained directory or signed tarball with checksum manifest. |
| **5. Load** | Experience Loader | Read manifest, parse JSON modules, resolve asset URLs via Asset Provider. |
| **6. Activate** | Runtime Engine | Apply active `themeId` (CSS vars), freeze `Runtime EventConfig` in memory. |
| **7. Render** | React Application | UI components consume configuration via `useEventConfig()` with zero layout shifts. |
| **8. Archive** | Storage / Versioning | Store completed event packs in versioned repository for future retrospective CTFs. |

---

## 10. Asset Resolution Strategy & Deployment Evolution

Asset handling supports three distinct deployment stages without requiring any modifications to the Experience Pack itself.

```mermaid
flowchart LR
    subgraph Pack ["Experience Pack"]
        APack["assets.json<br/>'branding.primaryLogo': 'organizer-logo.png'<br/>'models.idBadge3D': 'card.glb'"]
    end

    subgraph Provider ["Asset Provider Abstraction"]
        ProviderInterface["AssetProvider.resolve(category, key, logicalPath)"]
    end

    subgraph Stage1 ["Stage 1: Local Development"]
        LocalRes["Vite Asset Imports<br/>file:///assets/..."]
    end

    subgraph Stage2 ["Stage 2: Container Deployment"]
        ContainerRes["Static NGINX Server<br/>https://internal-app/static/assets/..."]
    end

    subgraph Stage3 ["Stage 3: Enterprise CDN"]
        CDNRes["Global CDN Edge (Cloudinary / Cloudflare)<br/>https://cdn.breakthebot.io/assets/..."]
    end

    APack --> ProviderInterface
    ProviderInterface -. Stage 1 .-> LocalRes
    ProviderInterface -. Stage 2 .-> ContainerRes
    ProviderInterface -. Stage 3 .-> CDNRes
```

### 10.1 Deployment Evolution Stages

#### Stage 1 — Local Development
- **Asset Storage**: Static assets stored inside `frontend-v2/src/assets/` or `frontend-v2/public/assets/`.
- **Resolution**: Asset Provider maps semantic keys to direct Vite module imports or local public URLs.
- **Goal**: Rapid local iteration without external network dependencies.

#### Stage 2 — Container Deployment (Internal Enterprise Staging)
- **Asset Storage**: Static assets baked into Docker container or mounted from a local storage volume.
- **Resolution**: Asset Provider resolves URLs relative to `/static/assets/{packId}/`.
- **Goal**: Deterministic, self-contained deployment in isolated intranet environments.

#### Stage 3 — Enterprise Production (CDN)
- **Asset Storage**: High-resolution graphics, 3D models (`.glb`), and introduction slide artwork hosted on Cloudinary, AWS CloudFront, or Cloudflare R2.
- **Resolution**: Asset Provider prefixes asset paths with the configured CDN origin (e.g., `https://cdn.breakthebot.io/experience/{packId}/v{version}/`).
- **Goal**: Sub-100ms global latency, automatic WebP/AVIF format optimization, and edge caching.

> **Key Takeaway**:
> *The Experience Pack's `assets.json` uses ONLY semantic keys and relative logical filenames. It NEVER hardcodes absolute URLs or CDN hostnames. The Asset Provider handles resolution dynamically based on environment configuration.*

---

## 11. Compatibility & Deployment Matrix

| Deployment Stage | Asset Storage Target | Loader Modifications Required | Experience Pack Changes Required |
| :--- | :--- | :--- | :--- |
| **Local Dev** | Bundled Local Files (`/assets`) | None (`LocalAssetProvider`) | **None (0 Changes)** |
| **Enterprise Container** | NGINX Static Root (`/static/assets`) | Environment Config (`StaticAssetProvider`) | **None (0 Changes)** |
| **Production CDN** | Edge CDN / Cloudinary | Environment Config (`CDNAssetProvider`) | **None (0 Changes)** |

---

## 12. Migration Strategy: `event-config.ts` → Experience Loader

To ensure uninterrupted development and zero frontend regressions, migration follows a safe 3-phase progression:

```mermaid
flowchart TD
    subgraph Phase1 ["Phase 1: Current State (GE-003 / Phase 1.2)"]
        EC["event-config.ts<br/>(Monolithic TypeScript Object)"]
        UI1["React UI Components"]
        EC --> UI1
    end

    subgraph Phase2 ["Phase 2: Dual-Mode Compatibility (GE-004.1)"]
        XP["src/experience/nexus/*.json"]
        EL["Experience Loader"]
        REC["Runtime EventConfig Bridge"]
        UI2["React UI Components (useEventConfig)"]
        
        XP --> EL
        EL --> REC
        REC -. Synchronized with .-> EC
        REC --> UI2
    end

    subgraph Phase3 ["Phase 3: Full Experience Engine (GE-004.2)"]
        XPMulti["Multiple Experience Packs (nexus, cyber, etc.)"]
        ELFull["Full Dynamic Experience Loader"]
        REC3["Immutable Runtime Snapshot"]
        UI3["React UI Components (useEventConfig)"]
        
        XPMulti --> ELFull
        ELFull --> REC3
        REC3 --> UI3
    end

    Phase1 --> Phase2
    Phase2 --> Phase3
```

### Step-by-Step Migration Plan:
1. **Preserve `useEventConfig()` Contract**: All React components already import from `@/lib/event-config` or use the unified config. The interface signature remains 100% frozen.
2. **Extract Default Experience Pack (`nexus`)**: Convert existing values in `event-config.ts` into standard JSON modules under `frontend-v2/src/experience/nexus/`.
3. **Build Lightweight Loader**: Implement the Experience Loader in `GE-004.1` to assemble the JSON modules into the exact `EventConfiguration` interface.
4. **Switch Default Source**: Point `event-config.ts` to export the loaded snapshot, ensuring 100% backward compatibility for all existing imports.

---

## 13. Engineering Invariants

1. **Zero UI Direct File Access**: React components MUST NEVER import JSON files directly from `src/experience/`. All consumption must flow through `useEventConfig()`.
2. **Pure Data Content**: Experience packs must never contain executable code, functions, React elements, or calculated gameplay logic.
3. **Theme Separation of Concerns**: Experience packs select a visual theme via `themeId`, but do not define raw color palettes, Tailwind tokens, or CSS classes. Theme definitions remain strictly in the Theme Registry.
4. **Server-Authoritative Gameplay**: Tier unlocking, hint text decryption, scoring rules, flag validation, and conversation histories are exclusively owned by the backend. Experience packs define only the presentation framing and terminology.
5. **Asset Resolution Decoupling**: Asset paths in `assets.json` must always be relative logical paths. Absolute URLs or domain names in experience packs are strictly prohibited.
6. **Immutable Runtime Config**: The generated `EventConfiguration` snapshot is frozen at initialization and treated as read-only.
7. **Strict Schema Compliance**: Every pack must declare a valid `schemaVersion` and `minimumFrontendVersion`. The loader must validate and reject corrupted packs on startup.

---

## 14. Implementation Readiness Checklist

| Item | Status | Verification & Target |
| :--- | :---: | :--- |
| **Experience Conceptual Model Finalized** | ✅ COMPLETE | Section 2 & Section 3 |
| **Ownership Boundaries Established** | ✅ COMPLETE | Section 4 (Ownership Matrix) |
| **Theme Separation Finalized (No `theme.json`)** | ✅ COMPLETE | Section 4.1 & Section 5 |
| **Folder Standard Specification Defined** | ✅ COMPLETE | Section 5 (`frontend-v2/src/experience/`) |
| **Manifest Schema v1.0 Specified** | ✅ COMPLETE | Section 6 (`manifest.json` contract) |
| **Semantic Asset Architecture Defined** | ✅ COMPLETE | Section 7 (`assets.json` categorization) |
| **Multi-Phase Validation Lifecycle Documented** | ✅ COMPLETE | Section 8 (5-phase validation sequence) |
| **Canonical Pack Lifecycle Documented** | ✅ COMPLETE | Section 9 (8-stage lifecycle) |
| **Asset Evolution Strategy Established** | ✅ COMPLETE | Section 10 & Section 11 (3-stage evolution) |
| **Migration Strategy Finalized** | ✅ COMPLETE | Section 12 (3-phase zero-downtime plan) |
| **Engineering Invariants Enforced** | ✅ COMPLETE | Section 13 (Core engineering rules) |
| *Experience Loader Implementation* | ⏳ PENDING | Scheduled for **GE-004.1** |
| *Asset Provider Implementation* | ⏳ PENDING | Scheduled for **GE-004.1** |
| *Default Pack Extraction (`nexus`)* | ⏳ PENDING | Scheduled for **GE-004.1** |

---

### Architectural Sign-Off
- **Specification Approval**: GE-004.0 Architectural Discovery & Refinements Complete
- **Next Milestone**: **GE-004.1 — Experience Pack Engine Implementation**
