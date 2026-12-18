# GE-005: Next Phase Plan (Gameplay Experience on `frontend-v2`)

- **Status**: Partly implemented. See §0 for what is done, done differently, and still open.
- **Builds on**: GE-001 to GE-004.1, GX-008
- **Assumption**: `frontend-v2` (Vite + React) is the only supported participant and admin UI. `frontend/` (Next.js) was deleted in Phase 5.0.

Per `CLAUDE.md`, only one phase is started at a time, and each phase begins with a design write-up and an approval gate. This document lists candidate phases in a recommended order. §1 to §4 are the original proposal, kept as written; §0 records the outcome.

---

## 0. Implementation status (2026-12-16)

The developer's answers to §4: delete `frontend/`; use Vitest; the backend `event.story` overrides the pack description; each event needs its own pack (the admin builds it, ADR-0014).

| Phase | Status | Difference from the proposal |
| :--- | :--- | :--- |
| **5.0** Retire `frontend/` | Done | Deleted outright (no compose profile). Compose service, `:3000` CORS entry and README updated; [ADR-0013](../adr/0013-frontend-v2-vite-spa.md) supersedes ADR-0010. |
| **5.1** Experience engine hardening | Done | GE-004.1 matches the `spider` pack; `mock-data.ts` deleted; Vitest test harness. Packs are validated with `zod` schemas (`experience/schema.ts`) and the module types derive from them. `manifest.json` has `minimumFrontendVersion` (checked against `EXPERIENCE_ENGINE_VERSION`) and `./x.json` module paths. A local asset provider (`experience/assets.ts`, `import.meta.glob`) resolves `assets.json` paths: the bundled prologue slides and the 3D badge files; the loader fails if a named file is not bundled. The missing `/logo.png` reference is gone (logos are uploaded per event). The HUD colours moved from `index.css` into `ThemeDefinition.hud` (`DEFAULT_HUD`), set as CSS variables in `App.tsx`. No page or component imports pack files directly. |
| **5.2** Story and prologue | Done, differently | Precedence rule as proposed: `event.story` wins, the pack's `story.description` is the fallback, and the dashboard refreshes it every 15 s. Slides come from the event's uploaded `prologueSlides` (title + image) with the bundled `spider/slides.ts` as fallback, not from `story.json` with heading/body/assetKey. Per-tier debrief lines: not done. |
| **5.3** Pack per event | Done, beyond the proposal | Instead of an `experience_pack_id` slug and a dropdown, the event stores an experience document (base pack + overrides + uploaded images, migration `0017_event_experience_and_assets`) and the admin gets a full pack editor ([ADR-0014](../adr/0014-event-experience-packs.md)). The config moved to a React context (`useEventConfig()`). Public `GET /experience` serves the login page. A second built-in pack exists: the neutral `break-the-bot` pack is the default and `spider` is the other choice. |
| **5.4** Tier Workspace decomposition | Done | `TierPage.tsx` went from 937 to 127 lines. Zones are components in `src/components/tier/` and data and actions are hooks in `src/hooks/tier/` (listed in GX-008 section 8). 15 behaviour tests written against the original file pass unchanged; no visual change. |
| **5.5** Gameplay moments | Done | Live leaderboard: done by polling every 15 s (ADR-0009 amendment), not server-sent events; Redis rejected. Accessibility: Escape closes dialogs, focus is trapped in open dialogs, dialogs are labelled, and the system "reduce motion" setting is respected (GX-007 section 4.4). Tier-solve moment: a debrief line from the tier's AI after the flag is accepted, set per tier in the event's pack (`debriefs`) with the pack's `ui.tier.debriefMessage` as fallback; no cutscene. Achievement badges: six server-awarded badges (first break, clean break, few words, quick break, first blood, bot breaker), stored in `participant_badges` and shown on the profile and the ID card ([ADR-0015](../adr/0015-achievement-badges.md)). Conversation reset: players start a fresh conversation with a tier; the old one is archived (`conversations.archived_at`, ADR-0002 amendment) and badges count every prompt. Not built: a tier-solve cutscene (the debrief line covers the moment). |

Backlog (§3): the duplicate root `tests/` folder is gone (only `tests/e2e/` remains). DEBT-01, DEBT-06, the CDN Asset Provider and replay/analytics are open. Uploaded images are served by the backend with immutable caching instead of a CDN, and unused ones can be deleted (`POST /admin/assets/cleanup`).

---

## 1. Where the repository stands today

Findings from reading the code, not only the docs:

| Area | Current state | Gap |
| :--- | :--- | :--- |
| Legacy frontend | `frontend/` still builds and runs in `docker-compose.yml` (port 3000). `README.md` documents only `frontend/`. Backend `CORS_ORIGINS` still lists `:3000`. | Two UIs ship from one stack. New contributors are pointed at the wrong one. ADR-0010 describes the old architecture. |
| Experience loader | `src/experience/loader.ts` statically imports the `spider` pack. Validation is hand-written `if` checks. | Only one pack can exist. `zod` is already a dependency but unused here. |
| Doc drift | GE-004.1 says the pack lives in `experience/nexus/` with theme `nexus-amber`. The real pack is `experience/spider/` with theme `spider-theme`. `spider/manifest.json` has no `minimumFrontendVersion`, and its module paths (`spider/branding`) don't match the GE-004 spec (`./branding.json`). | Docs no longer describe the code. |
| Assets | `spider/assets.json` holds only `primaryLogo: "/logo.png"`, and `public/logo.png` does not exist. `EventConfig` never exposes `assets`, so nothing reads the file. `EventProloguePage.tsx` imports four intro slides directly, and `Lanyard.tsx` imports `card.glb` directly. | The Asset Provider from GE-004 §10 was deferred and is missing. Swapping packs would still need code edits. |
| Theme | `ThemeDefinition` only carries an accent colour, a background enum, and a particle style. The Spider-Man HUD colours (`--hud-border`, `--hud-border-red`) are hardcoded in `index.css`. | Theme tokens are split between the registry and global CSS. |
| Story | Backend `events.story` is plain text that admins edit in `AdminEventsPage`. `DashboardPage` shows `eventConfig.story.description` from the pack instead. The prologue has a fixed four-slide structure (DEBT-05). | Two competing sources of story. Text an admin edits may never reach players. |
| Tier workspace | `TierPage.tsx` is 968 lines with only two inner helpers. | Hard to change safely. GX-008 defines a component inventory that the code doesn't follow yet. |
| Dead code | `src/lib/mock-data.ts` has no importers. | Small cleanup. |
| Frontend tests | One `node:test` file (`useChatCooldown.test.mjs`). There is no test script in `package.json`. | Verification is mostly `tsc` plus manual checks. |

---

## 2. Proposed phases

### Phase 5.0: Consolidate on `frontend-v2` (retire `frontend/`)

**Goal:** one frontend in the stack, the docs, and the CORS config.

- Remove the `frontend` service from `docker-compose.yml`, or first move it behind a `legacy` compose profile for one release so it can still be started on purpose.
- Rewrite the README quick start and run-locally steps for `frontend-v2` (Vite on 3001 in Docker; check the dev port in `vite.config.ts`).
- Drop `http://localhost:3000` from `CORS_ORIGINS`.
- Add an ADR that supersedes ADR-0010 and records why the project moved to `frontend-v2` (Vite SPA, direct API calls, no Next.js BFF proxy).
- Deleting the `frontend/` folder is a separate step that needs your explicit approval. Git history keeps it recoverable either way.

**Done when:** `docker compose up --build` starts postgres, migrate, backend, ollama, and frontend-v2 only, and login, a tier chat, and the leaderboard all work on :3001.

**Risk:** low. Check first that no deployment script or tunnel (the devtunnels origin) still targets :3000.

### Phase 5.1: Experience engine hardening (finishes GE-004.1)

**Goal:** make the existing single pack fully data-driven, so that a second pack needs no code changes.

1. **Correct the docs:** update GE-004.1 to describe `spider/` as it really is, and make `manifest.json` match the spec (`minimumFrontendVersion`, `./x.json` module paths).
2. **Schema validation:** replace the hand-written checks with `zod` schemas (the dependency is already pinned) and derive the `Raw*Module` types from them with `z.infer`. This removes the duplicated interfaces in `types.ts` and `event-config.ts`.
3. **Local Asset Provider:** expose `assets` on `EventConfig`. Resolve semantic keys (`introSlides`, `models.idBadge3D`, `branding.primaryLogo`, `backgrounds.*`) through a `LocalAssetProvider`, using `import.meta.glob` over `src/assets/<packId>/`. Remove the direct imports from `EventProloguePage` and `Lanyard`, and fix or remove the missing `/logo.png` reference.
4. **Theme tokens:** move the HUD colours from `index.css` into `ThemeDefinition` and set them as CSS variables in `App.tsx`, the same way the accent is set today.
5. **Cleanup:** delete `mock-data.ts`.
6. **Test harness:** add a `test` script. Either keep `node:test` or add `vitest`, which fits Vite; that choice needs approval as a new dependency. Cover the loader (valid pack passes, missing key fails loudly) and `formatTemplate`.

**Done when:** `npm run build` and `npm test` pass, the UI looks the same as before, and `grep "@/assets"` finds no imports in `pages/` or `components/`.

### Phase 5.2: Story and prologue engine (DEBT-05)

**Goal:** packs define the narrative structure, admins can still edit the briefing, and it is clear which source wins.

- Extend `story.json` with `prologue.slides[]`, each slide holding `{ id, heading, body, assetKey }`. `EventProloguePage` renders N slides from config instead of a fixed four.
- **Decision needed, source precedence.** Recommended rule: the pack owns the presentation (slide structure, art, lore), and the backend `event.story` owns the operational briefing. When `event.story` is set, the Dashboard shows it; otherwise it falls back to the pack's `story.description`. This fixes the current case where text an admin edits is hidden.
- Optional: post-solve "debrief" lines per tier, keyed by tier `order` in the pack. These are flavour text only, so they don't break the rule that the backend owns tier data.

**Done when:** adding or removing a slide in JSON changes the prologue with no TSX edit, and an admin-edited story appears on the Dashboard.

### Phase 5.3: Bind an experience pack to an event (backend + frontend)

**Goal:** each event chooses its pack. This is the "Theme Engine" and "Challenge Event Packs" row of GE-002 §6.

- Backend: an additive migration `0017_event_experience_pack` adds a nullable `events.experience_pack_id` (string). Thread it through the `Event` entity, the repository, `CreateEvent`/`UpdateEvent`, and the admin and public event schemas. Validate the value only as a slug, because the backend must not need to know the pack catalogue.
- Frontend: the loader becomes a registry of bundled packs keyed by `id`. The active pack is chosen at runtime from the live event, with a fallback to the default pack. `useEventConfig()` moves from a module-level constant to a React context, so the call signature stays the same but the value can change. Components that import `eventConfig` directly (`App.tsx`, `InteractiveBackground.tsx`, `useChatCooldown.ts`, and others) need to switch to the hook.
- Admin: add a pack dropdown in `AdminEventsPage`.
- Ship a second, small pack (for example a neutral `default` pack) to prove that switching works.

**Done when:** changing an event's pack in admin re-skins the participant UI after a reload, an unknown id falls back cleanly with a console warning, and backend tests cover the new field.

**Risk:** medium. Moving from a module constant to context touches every page, so the hook migration should be its own sub-step.

### Phase 5.4: Tier Workspace decomposition (GX-008)

**Goal:** split `TierPage.tsx` into the GX-008 component inventory without changing behaviour.

- Extract the conversation panel, composer and cooldown, Intel/hint panel, flag panel, score header, and solved state into `src/components/tier/`. Move data fetching and mutations into hooks such as `useTierDetail`, `useSendMessage`, `useRevealHint`, and `useSubmitFlag`, matching the old frontend's hook pattern.
- No visual changes in this phase. A pure refactor is easy to review and to roll back.

**Done when:** `TierPage.tsx` is a composition of components under about 200 lines, and a manual checklist (chat, cooldown, hint lock/reveal, flag accept/reject, solved state) passes.

This phase can run before 5.3 if you want the tier workspace easier to change sooner.

### Phase 5.5: Gameplay moments (feel and feedback)

Candidate features to pick from once 5.1 to 5.4 exist. Each would get its own design note:

- **Tier-solve sequence:** a cutscene or debrief driven by pack data, building on `celebration.ts` and the confetti.
- **Live leaderboard (DEBT-02):** server-sent events instead of polling. Needs a backend broadcaster port; avoid adding Redis until there is more than one backend replica.
- **Conversation reset per tier (DEBT-04, smallest version):** let a player start a fresh thread without losing the old one. Needs a schema change.
- **Achievement badges:** reuse the existing badge renderer and lanyard for milestones (first solve, no-hint solve). Scores stay server-side.
- **Accessibility and reduced motion:** audit against GX-006 and GX-007, since the prologue, 3D lanyard, and confetti are heavy.

---

## 3. Backlog (not experience-focused, tracked for completeness)

- Done since: per-tier guardrails ([ADR-0016](../adr/0016-tier-guardrails.md)): Off, Light and Strict presets, in-character refusals, withheld replies kept for audit. A guard-model (second LLM) check is left as a later option.

- DEBT-01: in-memory rate limiter. This becomes a problem only with more than one backend replica. The load rehearsal (`tests/load/rehearsal.py`) showed one backend process handles 50 players: chat p95 within 0.5 s of the model's reply time, other requests p95 under 160 ms after the login burst.
- DEBT-06: tier-gated challenge asset pipeline (signed URLs).
- CDN Asset Provider (GE-004 §10, stage 3).
- Replay sessions and adversarial analytics (GE-002 §1.7).
- Root `tests/` duplicates hint tests outside `backend/tests/`. Decide on one location.

---

## 4. Recommended order and open questions

**Order:** 5.0, then 5.1, then 5.2, then 5.4 and 5.3 (either order), then 5.5.

5.0 and 5.1 are low-risk and remove confusion. 5.2 fixes a visible gap for players. 5.3 is the first change that crosses the backend boundary.

**Questions to settle before starting:**

1. Phase 5.0: should `frontend/` be deleted, or kept for one release behind a compose profile?
2. Phase 5.1: should frontend tests use `vitest` (new dependency) or the existing `node:test`?
3. Phase 5.2: do you accept the story precedence rule (backend `event.story` overrides the pack description)?
4. Phase 5.3: is pack-per-event needed for the next real event, or is one pack per build enough for now? If one pack is enough, 5.3 can move to the backlog.
