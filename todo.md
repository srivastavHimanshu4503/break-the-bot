# To-do: items that need your decision or action

Claude keeps this list current. Each item says what is needed from you. Tick it, or reply in
chat with your decision, and the item moves to "Done".

## Needs your action (only you can do these)

- [x] **Rotate the leaked database password.** The remote database credential was
      committed in `docker-compose.yml` (commit `90ff383`; this file repeated it until the
      redaction commit). It's removed from the current files but still in Git
      history. Change that password on the server. Scrubbing it from history would also need
      a force-push; say if you want that.
- [ ] **Branch protection on `main`** (GitHub → Settings → Branches): require the four CI
      jobs `Backend unit tests`, `Backend integration tests (full API suite)`,
      `Frontend tests, typecheck, lint, build`, `End-to-end tests (Playwright)`.
- [ ] **Merge PR #11** (`test/foundation` into `main`) with a normal merge commit. PRs #2 to
      #9 went into `test/foundation` instead of `main` because each one's base was the
      previous branch; #11 brings them all to `main`.
- [ ] **Approve each `git push`.** Standing rule in `CLAUDE.md`: Claude asks every time.

## Needs your decision

### Uncommitted files of yours
- [ ] `backend/.env.example` has your uncommitted edits. Commit, discard, or let Claude
      include them? Claude would also add a line documenting `LLM_PROVIDER=scripted`.
- [ ] `docs/gameplay-engineering/GE-005-next-phase-plan.md` is untracked. Commit it?

### Findings from the API test suite (T.2)
- Resolved in Phase 2 with the recommended options (see Done).

### Dependencies
- Resolved in Phase 4 (see Done).
- [x] **Scheduled dependency audit** added: `.github/workflows/audit.yml` (weekly + manual).

### Scope of upcoming phases
- [x] **Lint debt:** fixed in Phase 5 (see Done).
- [x] **Docs follow-up:** `RELEASE_CHECKLIST.md` rewritten for `frontend-v2` (done).
- [x] **Leaderboard live updates:** polls every 15 s on the leaderboard page (no Redis).
- [x] **Dialogs close on Escape** (done; focus trapping is still not implemented, see GX-007).
- [x] **Live event story:** the dashboard shows the admin-edited `event.story` (falls back to
      the pack's description) and picks up edits during a live event within 15 s.
- [x] **`frontend/` deleted** (with its compose service and the `localhost:3000` CORS entry).
- [x] **Experience pack per event:** decided. The admin picks a built-in pack or fills in
      their own (story, prologue images, branding, wording, accent colour); no light/dark or
      free-form colour themes. Images are cached by players' browsers (ADR-0014). In progress.
- [x] **InMobi / Encore references** removed (the platform is yours now).
- [x] **Dev tunnel origin:** removed from CORS (compose, `.env.example`, the default origin
      regex) and from `frontend-v2/src/lib/api.ts`. Your local `backend/.env` still lists it;
      delete that entry yourself (Claude doesn't edit your `.env`).

## In progress (Claude)

- Delete unused images: admin **Delete Unused Images** button and `POST /admin/assets/cleanup`
  (branch `feat/unused-asset-cleanup`). Keyboard focus trap in dialogs (branch
  `feat/dialog-focus-trap`).
- PRs #1 to #9 are merged into `test/foundation`; PR #11 brings them into `main` (open,
  CI green, waiting for your merge). New work branches from `main` and targets `main`.
- Branch `feat/event-experience-packs` (ADR-0014), in phases: 1. backend storage, image
  upload and public cached serving (merged); 2. frontend loads the live event's pack (PR #12);
  3. admin pack editor (branch `feat/experience-pack-editor`); 4. E2E milestone.

## Done

- Phase 5 (lint debt): all 49 suppressed lint errors fixed and `eslint-suppressions.json`
  deleted; lint now reports 0 errors and 0 warnings. Removed dead code that was never
  rendered or imported (55 shadcn/ui files, `InteractiveBackground`, `mock-data`, two
  hooks, `Table`, `not-found`) and 44 dependencies only they used. TierPage, Layout,
  admin Tiers, AuthProvider, and the chat cooldown now derive state instead of syncing it
  in effects.

- Phase 4 (dependency security): backend FastAPI 0.115→0.168 (Starlette 1.10), PyJWT
  2.10→2.15, pytest 9 + pytest-asyncio 1.5, `pip-audit` added; frontend `npm audit fix`,
  `zod` 3→4, unused `@tailwindcss/typography` removed. All audits at 0 known vulnerabilities.
  Behavior change: a missing bearer token now returns 401 (was 403).
- Phase 3 (docs cleanup): README rewritten for the current system; architecture document
  reconciled with the code (tables, providers, auth, admin, frontend, flows); developer guide
  migration head `0016`; 300 absolute `file:///` links in GE/GX docs made relative and wrong
  ADR citations corrected; GE-004.1 matches the `spider` pack; ADR-0013 supersedes ADR-0010;
  architecture index lists all 13 ADRs; `scripts/check_doc_links.py` added and run in CI.
- Phase 2: one-time passwords are deleted at the participant's first sign-in (admin list
  shows "Used (signed in)"); a wrong flag on a solved tier returns `correct: false`; a live
  event can't be deleted (409, and no Delete button while live).
- Phase 1: pages no longer mount twice after navigation (typed input was discarded). Fixed in
  `App.tsx`; guarded by `src/App.test.tsx` and an E2E regression test.
- Testing policy, documentation rules, and standing permissions in `CLAUDE.md`.
- Test foundation milestone (T.1–T.6): backend unit + integration suites, frontend Vitest
  suite, Playwright E2E, GitHub Actions CI. Pushed as `test/foundation`.
