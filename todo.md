# To-do: items that need your decision or action

Claude keeps this list current. Each item says what is needed from you. Tick it, or reply in
chat with your decision, and the item moves to "Done".

## Needs your action (only you can do these)

- [x] **Rotate the leaked database password.** `btb:Btb2026EventDbKey9x@34.143.221.199` was
      committed in `docker-compose.yml`. It's removed from the current files but still in Git
      history. Change that password on the server. Scrubbing it from history would also need
      a force-push; say if you want that.
- [ ] **Branch protection on `main`** (GitHub → Settings → Branches): require the four CI
      jobs `Backend unit tests`, `Backend integration tests (full API suite)`,
      `Frontend tests, typecheck, lint, build`, `End-to-end tests (Playwright)`.
- [ ] **Merge the stacked PRs in order:** #1 `test/foundation` → `main`, then #2, #3, #4, #5, #6.
      Each targets the previous phase's branch; after a merge, GitHub retargets the next PR
      to `main` if the merged branch is deleted (otherwise change its base to `main`).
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
- [ ] **Leaderboard doesn't update live.** `frontend-v2` neither polls nor receives pushes;
      other players' solves appear only after a reload (GE-002 DEBT-02). Add light polling
      (e.g. every 15 s on the leaderboard page) as a quick fix, or wait for a push channel?
- [ ] **Dialogs ignore Escape.** No `frontend-v2` dialog closes with the Escape key (an
      accessibility gap, GX-007). Fix in a small phase?
- [ ] **GE-005 open questions:**
      - Delete `frontend/` (Next.js), or keep it one release behind a compose profile?
      - Story precedence: should the admin-edited `event.story` override the pack's description
        on the dashboard?
      - Is one experience pack per event needed for the next real event, or is one per build
        enough for now?
- [ ] **Dev tunnel origin:** `https://j9gx0tsg-3001.inc1.devtunnels.ms` is hard-coded in
      CORS settings and `frontend-v2/src/lib/api.ts`. Still needed?

## In progress (Claude)

- Nothing. Open decisions above: live leaderboard updates, Escape-to-close dialogs, GE-005 questions, dev-tunnel origin.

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
