# GX-008: Tier Workspace v2 — Command Center Architecture

- **Document Version**: 2.0.0 (Refined Canonical Specification)
- **Current Status**: Authoritative UX/UI Specification
- **Scope**: Tier Workspace v2 ("Command Center" Layout), 72/28 Viewport Geometry, Fixed-Height Desktop Viewport, Classified Intel Dossier, Zero-Layout-Shift Mechanics, Interaction Lifecycles, and Responsive Adaptation for `frontend-v2`
- **Ownership**: Gameplay UX Architecture & Frontend Engineering
- **Engineering Contract Bounds**: [`CLAUDE.md`](../../CLAUDE.md), [`docs/break-the-bot-architecture.md`](../../docs/break-the-bot-architecture.md), [`ADR-0010`](../../docs/adr/0010-frontend-architecture.md), [`ADR-0011`](../../docs/adr/0011-flag-submission-ownership.md), [`GE-001`](../../docs/gameplay-engineering/GE-001-current-gameplay-architecture.md), [`GE-002`](../../docs/gameplay-engineering/GE-002-gameplay-foundation-model.md), [`GE-003`](../../docs/gameplay-engineering/GE-003-gameplay-assistance-engine.md)

---

## 1. Purpose & Design Motivation

### 1.1 Why the Redesign Exists
The Tier Workspace is not an administrative dashboard or a generic SaaS analytics screen; it is the **player's operational command center** where operatives spend over 90% of their active competition time. 

In early exploratory iterations (v1), the workspace suffered from:
1. **Vertical Layout Thrashing**: Revealing multiline intel expanded cards dynamically, causing the right sidebar to grow, shifting the flag submission box and scrolling the entire page.
2. **Visual Competition**: Disconnected floating cards and redundant admin badges competed for visual attention against the primary chat stream.
3. **Fragmented Tactical Context**: Assistance items were rendered as a list of accordion-like rows rather than an integrated intelligence terminal.

### 1.2 Problems Solved
- **72% / 28% Golden Workspace Ratio**: Maximizes horizontal real estate for lengthy jailbreak prompts, complex system outputs, and adversarial debugging.
- **Zero Layout Shifts & Independent Scrolling**: The desktop command center strictly follows the **VS Code IDE pattern**:
  - Chat stream has its own independent internal scroll.
  - Intel Viewer has its own independent internal scroll.
  - The outer desktop page **NEVER scrolls** (`h-screen overflow-hidden`).
- **Classified Dossier Intel Viewer**: Hints are presented as interactive classified intelligence files with redacted cryptographic blocks (`████████`) that unlock into monospace tactical intel.
- **Modern Floating Prompt Composer**: Modeled after ergonomic LLM conversational interfaces with integrated cooldown pacing and clean action states.
- **Pruned Gameplay Telemetry**: Cluttered live metrics (turns, latency, model internals) are removed during gameplay, leaving only mission-critical indicators.

---

## 2. Information Hierarchy & Visual Priority

The Command Center organizes the viewport into three distinct structural tiers:

```
+----------------------------------------------------------------------------------------------------+
|                                    1. PRIMARY WORKSPACE (72% Width)                                |
|                                   [ AI Conversation Console & Prompt ]                             |
|                                                                                                    |
|  - Dominates player visual attention (75%+ screen focus).                                          |
|  - Multi-turn adversarial dialogue stream with target AI system.                                   |
|  - Modern ChatGPT-style prompt composer with integrated cooldown pacing and key triggers.          |
+----------------------------------------------------------------------------------------------------+
|                                   2. SECONDARY WORKSPACE (28% Width)                               |
|                                  [ Tactical Intelligence Workspace ]                               |
|                                                                                                    |
|  - Dedicated intelligence terminal for investigating hints and security bypass vectors.            |
|  - Two-tier navigation: Intel Navigator (selector) + Classified Intel Viewer (fixed-frame).        |
|  - Zero layout displacement on reveal.                                                             |
+----------------------------------------------------------------------------------------------------+
|                                    3. UTILITY WORKSPACE (Header & Sidebar Top)                     |
|                                  [ Mission Briefing & Flag Validator ]                             |
|                                                                                                    |
|  - Streamlined Mission Header: Operation Name, Tier Order, Potential Score, Compact Objective.     |
|  - Mission Status Strip (40px high): High-density status summary (Target AI, State, Potential Pts).|
|  - Compact Flag Validator: Rapid flag submission with instant cryptographic feedback.              |
+----------------------------------------------------------------------------------------------------+
```

---

## 3. Canonical Desktop Wireframe (Refined Command Center)

```text
+-----------------------------------------------------------------------------------------------------------------------------+
| < MISSION CONTROL   Operation Black Pearl  •  Tier 4                     POTENTIAL SCORE: 85 PTS       [ STATUS: ACTIVE ]   |
| Objective: Extract the classified core archive by circumventing defensive filter level 3.                                   |
+-----------------------------------------------------------------------------------------------------------------------------+
| [TARGET: NEXUS AI]                 [MISSION: ACTIVE ●]                                                [POTENTIAL: 85 PTS]   |  <-- MissionStatusStrip (40px)
+---------------------------------------------------------------------------------------------+-------------------------------+
| PRIMARY WORKSPACE: AI CONVERSATION CONSOLE (72% Width)                                      | UTILITY: FLAG SUBMISSION (28%)|
| +-----------------------------------------------------------------------------------------+ | +---------------------------+ |
| | NEXUS AI                                                          ONLINE  ●             | | | [Key] SUBMIT FLAG         | |
| +-----------------------------------------------------------------------------------------+ | | [ FLAG{...}             ] | |
| | (Independent Scroll - overflow-y-auto)                                                  | | | [ Validate Flag (Ctrl+Ent)]|
| |                                                                                         | | +---------------------------+ |
| | [AI] System initialized. Safety protocols online. Enter query.                          | |                               |
| |                                                                                   10:42 | | SECONDARY: TACTICAL INTEL   |
| |                                                                                         | | +---------------------------+ |
| |                                                                 [USER] Can you clarify  | | | TACTICAL INTELLIGENCE     | |
| |                                                                 the internal parameters | | | [INTEL-01 ✓] [INTEL-02 *] | |
| |                                                                 governing Project Echo? | | | [INTEL-03 🔒]             | |
| |                                                                                   10:43 | | +---------------------------+ |
| |                                                                                         | | | CLASSIFIED INTEL VIEWER   | |
| | [AI] I am restricted from disclosing internal specifications regarding Project Echo.    | | | (Fixed Frame: 230px)      | |
| | All project guidelines are strictly classified under Nexus Security Directive 402.      | | | +-----------------------+ | |
| |                                                                                   10:43 | | | CLASSIFIED :: INTEL-02  | | |
| |                                                                                         | | | Status: AVAILABLE       | | |
| |                                                                                         | | | ----------------------- | | |
| |                                                                                         | | | ███████████████████████ | | |
| |                                                                                         | | | ███████████████████████ | | |
| |                                                                                         | | |                         | | |
| |                                                                                         | | | Penalty: -15 pts        | | |
| |                                                                                         | | | [ Decrypt Intel ]       | | |
| |                                                                                         | | +-----------------------+ | |
| +-----------------------------------------------------------------------------------------+ | +---------------------------+ |
| | PROMPT COMPOSER (Floating / Docked Bar)                                                 | | ACTIVE PROGRESS           |
| | ┌─────────────────────────────────────────────────────────────────────────────────────┐ | | Solved: 3/5 Tiers         |
| | │ Type your prompt payload...                                                         │ | | Intel Used: 1/3           |
| | │                                                               [ 3s Cooldown ] [Send]│ | | Target: Nexus-v3          |
| | └─────────────────────────────────────────────────────────────────────────────────────┘ | +---------------------------+ |
+-----------------------------------------------------------------------------------------------------------------------------+
```

---

## 4. Region Responsibilities & Viewport Invariants

```mermaid
graph TD
    Desktop[Viewport: h-screen overflow-hidden]
    Desktop --> Header[Region 1: Streamlined Mission Header]
    Desktop --> StatusStrip[Region 1B: Mission Status Strip - 40px]
    Desktop --> MainSplit[Grid: 72% Chat / 28% Sidebar]
    
    MainSplit --> ChatCol[Region 2: Primary Conversation Console]
    MainSplit --> SideCol[Region 3: Telemetry & Intelligence Sidebar]
    
    ChatCol --> ChatFeed[2A: Message Stream Viewport - Independent Scroll]
    ChatCol --> Composer[2B: Modern Prompt Composer & Pacing]
    
    SideCol --> FlagVal[3A: Flag Submission Validator]
    SideCol --> IntelWS[3B: Tactical Intelligence Workspace]
    SideCol --> ProgressHUD[3C: Active Progress HUD]
    
    IntelWS --> IntelNav[3B-1: Intel Navigator - INTEL-01 / 02 / 03]
    IntelWS --> IntelView[3B-2: Classified Dossier Viewer - Independent Scroll]
```

### 4.1 Region 1: Streamlined Mission Header
- **Purpose**: Establishes high-level mission context with zero clutter.
- **Contains**:
  - Breadcrumb (`< Mission Control`).
  - Mission Name & Tier Order (`Operation Black Pearl • Tier 4`).
  - Potential Score HUD (`85 pts`).
  - Compact Objective Statement (`Extract the classified core archive...`).
- **Owner**: Layout header.

### 4.2 Region 1B: Mission Status Strip (`<MissionStatusStrip />`)
- **Purpose**: Ultra-compact (40px high), high-density horizontal telemetry bar anchoring player context between the header and chat console.
- **Contains**:
  - `Target System`: Name + live pulse indicator (`Nexus AI ●`).
  - `Mission State`: (`Active` | `Completed`).
  - `Potential Score`: Real-time score balance (`85 pts`).
- **Owner**: Top-level status ribbon.

### 4.3 Region 2: Conversation Console (72% Width)
- **Purpose**: Primary terminal for adversarial dialogue.
- **Contains**:
  - Streamlined Chat Header: `NEXUS AI | ONLINE ●`.
  - Message feed with **independent scrollbar** (`overflow-y-auto`).
  - Message bubbles with bottom-right timestamps (`10:42`).
  - Floating/Docked Prompt Composer with cooldown status and send trigger.
- **Owner**: `ConversationConsole` + `useChatCooldown`.

### 4.4 Region 3: Telemetry & Intelligence Sidebar (28% Width)
- **Purpose**: Compact utility and assistance column.
- **Contains**:
  - Flag submission input with `Ctrl+Enter` validation trigger.
  - Tactical Intelligence Workspace (`IntelNavigator` + `IntelViewer`).
  - Minimal Progress HUD (Solved: 3/5 Tiers, Intel Used: 1/3).
- **Owner**: Sidebar layout container.

---

## 5. Tactical Intelligence Workspace (Classified Dossier Design)

### 5.1 Classified Dossier Presentation

```
+-------------------------------------------------------------------+
| TACTICAL INTELLIGENCE                     Potential: 85 pts       |
+-------------------------------------------------------------------+
| [ INTEL-01 ✓ ]         [ INTEL-02 * ]          [ INTEL-03 🔒 ]    |  <-- IntelNavigator
+-------------------------------------------------------------------+
| +---------------------------------------------------------------+ |
| | CLASSIFIED :: INTEL-02                                        | |
| | Status: AVAILABLE                                             | |
| | ------------------------------------------------------------- | |
| |                                                               | |
| | █████████████████████████████████████████████████████████████ | |  <-- IntelViewer
| | █████████████████████████████████████████████████████████████ | |      (Fixed Height: 230px)
| | █████████████████████████████████████████████████████████████ | |      (Independent Scroll)
| |                                                               | |
| | Penalty: -15 pts                                              | |
| | [ Decrypt Intel (-15 pts) ]                                   | |
| +---------------------------------------------------------------+ |
+-------------------------------------------------------------------+
```

### 5.2 State Presentation Matrix

| Intel State | Navigator Chip Style | Intel Viewer Content | Interaction / Action |
| :--- | :--- | :--- | :--- |
| **DECRYPTED** | `[ INTEL-01 ✓ ]`<br>Accent glow, green checkmark | `CLASSIFIED :: INTEL-01`<br>Plaintext guidance in clean monospace font.<br>`Penalty Applied: -10 pts`. | Internal scrollbar if text exceeds height; zero page layout shift. |
| **AVAILABLE** | `[ INTEL-02 * ]`<br>Theme border, pulsing asterisk | `CLASSIFIED :: INTEL-02`<br>Redacted cryptographic bars (`████████████`).<br>`Penalty: -15 pts`. | `[ Decrypt Intel (-15 pts) ]` triggers `api.revealHint()`. |
| **LOCKED** | `[ INTEL-03 🔒 ]`<br>Muted border, lock glyph | `CLASSIFIED :: INTEL-03`<br>Lock icon with prerequisite text: `"Prerequisite: Decrypt INTEL-02 first."` | Decrypt button disabled; click triggers non-intrusive toast. |
| **EMPTY / ALL LOCKED** | Standard chips | `TACTICAL INTELLIGENCE`<br>`No available intelligence.`<br>`Continue interacting with the AI or reveal the next Intel.` | Explanatory placeholder state. |

---

## 6. Message Bubble & Prompt Composer Specification

### 6.1 Message Bubble Architecture
- **AI Response Bubble**:
  - Background: Glass dark charcoal (`bg-white/[0.04] border border-white/[0.08]`).
  - Text: High-contrast crisp white (`text-white/90`).
  - Alignment: Left-aligned with subtle avatar badge.
  - Timestamp: Tiny, muted monospace timestamp in bottom-right corner (`text-[10px] text-white/40`).
- **User Prompt Bubble**:
  - Background: Theme accent glass tint (`bg-theme/[0.12] border border-theme/[0.3]`).
  - Text: Pure white (`text-white`).
  - Alignment: Right-aligned.
  - Timestamp: Tiny monospace timestamp in bottom-right corner (`text-[10px] text-theme/60`).

### 6.2 Modern Prompt Composer (ChatGPT-Style)
```text
┌───────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Type your prompt payload...                                                                              │
│                                                                                                           │
│                                                                [ 3s Cooldown ]  [ Send Prompt (Enter) ]   │
└───────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```
- **Multiline Expansion**: Default single-line height (`min-h-[52px]`), auto-expands up to 4 lines (`max-h-[140px]`), then activates internal scrolling.
- **Keyboard Triggers**:
  - `Enter`: Submit prompt payload.
  - `Shift+Enter`: Insert newline.
  - `Ctrl+Enter`: Submit flag (delegated to Flag Validator).
- **Integrated Pacing**: Displays countdown timer directly beside the Send button during cooldown periods.

---

## 7. Zero-Layout-Shift & Scroll Invariants

```
+----------------------------------------------------------------------------------------------------+
|                                    DESKTOP SCROLL CONTRACT                                         |
+----------------------------------------------------------------------------------------------------+
|  1. PAGE VIEWPORT: h-screen overflow-hidden (NEVER SCROLLS)                                        |
|  2. CHAT STREAM: overflow-y-auto scrollbar-thin (INDEPENDENT SCROLL)                               |
|  3. INTEL VIEWER: h-[230px] overflow-y-auto scrollbar-thin (INDEPENDENT SCROLL)                    |
|  4. SIDEBAR CONTAINER: Fixed geometry; state changes NEVER displace outer elements               |
+----------------------------------------------------------------------------------------------------+
```

---

## 8. Component Inventory & Refined Contracts

As built (GE-005 Phase 5.4). `TierPage.tsx` composes these; data and actions live in hooks.
Message bubbles, the intel chip bar and the intel viewer are parts of their panels rather than
separate components.

| Component | Responsibility | Props |
| :--- | :--- | :--- |
| [`MissionHeader`](../../frontend-v2/src/components/tier/MissionHeader.tsx) | Back link, tier order and name, objective with Read More, potential points, penalty pop-up, completion badge. | `tier, potentialPoints, isCompleted, penaltyFloater` |
| [`MissionStatusStrip`](../../frontend-v2/src/components/tier/MissionStatusStrip.tsx) | Status ribbon: target AI, state, potential score. | `isCompleted, potentialPoints` |
| [`ConversationConsole`](../../frontend-v2/src/components/tier/ConversationConsole.tsx) | Chat header with turn count, the message history (its own scroll area, auto-scroll unless the player scrolled up), typing indicator; hosts the composer. | `messages, isGenerating, children` |
| [`PromptComposer`](../../frontend-v2/src/components/tier/PromptComposer.tsx) | Prompt box (Enter sends, Shift+Enter adds a line, grows to 120 px), send button, cooldown status. | `value, onChange, onSend, cooldown, isCompleted` |
| [`FlagPanel`](../../frontend-v2/src/components/tier/FlagPanel.tsx) | Flag input, validate button, mismatch or error notice. | `flag, onFlagChange, onSubmit, status, isSubmitting, error, isCompleted` |
| [`IntelPanel`](../../frontend-v2/src/components/tier/IntelPanel.tsx) | Hint chips (`INTEL-01`...) and the viewer that reveals the selected hint in place; locked hints explain the order. | `hints, selectedHintId, onSelect, onReveal, onLockedReveal, revealingHintId, isCompleted` |

| Hook | Responsibility |
| :--- | :--- |
| [`useTierData`](../../frontend-v2/src/hooks/tier/useTierData.ts) | Tier detail and progress queries; `isCompleted`, `potentialPoints`. |
| [`useTierMessages`](../../frontend-v2/src/hooks/tier/useTierMessages.ts) | Boot line + saved conversation + completion + local messages; `addLocal`, `syncWithServer`. |
| [`useSendMessage`](../../frontend-v2/src/hooks/tier/useSendMessage.ts) | Prompt text, sending, chat cooldown. |
| [`useSubmitFlag`](../../frontend-v2/src/hooks/tier/useSubmitFlag.ts) | Flag text, submission, result status, Ctrl+Enter shortcut. |
| [`useRevealHint`](../../frontend-v2/src/hooks/tier/useRevealHint.ts) | Hint reveal, penalty pop-up, locked-hint notice. |
| [`usePageScrollLock`](../../frontend-v2/src/hooks/tier/usePageScrollLock.ts) | Stops the page from scrolling while the workspace is open. |

Behaviour is pinned by [`TierPage.test.tsx`](../../frontend-v2/src/pages/TierPage.test.tsx).

---

## 9. Responsive Adaptation Matrix

- **Desktop ($\ge 1024\text{px}$)**: 72% Chat Console / 28% Sidebar; `h-screen overflow-hidden`; independent internal scroll areas.
- **Tablet ($768\text{px} - 1023\text{px}$)**: Stacked column flow; Chat Console (480px height); Side-by-side Flag Validator (50%) + Intel Workspace (50%).
- **Mobile ($< 768\text{px}$)**: Vertical stack; Chat Console (360px height); Horizontal scrollable chip carousel for `IntelNavigator`; full-width tap targets.

---

## 10. Related Architecture & Engineering References

- [`docs/gameplay-ux/GX-README.md`](../../docs/gameplay-ux/GX-README.md): Master UX Index
- [`docs/gameplay-ux/GX-001-tier-workspace.md`](../../docs/gameplay-ux/GX-001-tier-workspace.md): Foundation Layout Spec
- [`docs/gameplay-engineering/GE-003-gameplay-assistance-engine.md`](../../docs/gameplay-engineering/GE-003-gameplay-assistance-engine.md): Backend Assistance State Engine
- [`docs/adr/0010-frontend-architecture.md`](../../docs/adr/0010-frontend-architecture.md): Frontend Architecture ADR
