# To-do: items that need your decision or action

Claude keeps this list current. Each item says what is needed from you. Tick it, or reply in
chat with your decision, and the item moves to "Done".

## Needs your action (only you can do these)

- [ ] **Rotate the leaked database password.** `btb:Btb2026EventDbKey9x@34.143.221.199` was
      committed in `docker-compose.yml`. It's removed from the current files but still in Git
      history. Change that password on the server. Scrubbing it from history would also need
      a force-push; say if you want that.
- [ ] **Branch protection on `main`** (GitHub → Settings → Branches): require the four CI
      jobs `Backend unit tests`, `Backend integration tests (full API suite)`,
      `Frontend tests, typecheck, lint, build`, `End-to-end tests (Playwright)`.
- [ ] **Merge `test/foundation` into `main`.** CI run #1 on the pushed branch passed all four
      jobs. Open the PR, review, and merge (or tell Claude to open it).
- [ ] **Approve each `git push`.** Standing rule in `CLAUDE.md`: Claude asks every time.

## Needs your decision

### Uncommitted files of yours
- [ ] `backend/.env.example` has your uncommitted edits. Commit, discard, or let Claude
      include them? Claude would also add a line documenting `LLM_PROVIDER=scripted`.
- [ ] `docs/gameplay-engineering/GE-005-next-phase-plan.md` is untracked. Commit it?

### Findings from the API test suite (T.2), current behavior, not yet changed
- [ ] **Plaintext one-time passwords.** Stored unencrypted in the `otp` table and returned by
      `GET /admin/users`. Keep (event logistics), or show once and store only the hash?
- [ ] **Solved tier accepts any flag.** Submitting any flag to an already-solved tier returns
      `correct: true` (no points). Should a wrong flag on a solved tier return `correct: false`?
- [ ] **Live events can be deleted.** `DELETE /admin/events/{id}` works on a live event and
      erases all gameplay data. Block deleting live events (end first)?

### Dependencies
- [ ] **Vulnerable packages in the shipped frontend:** `zod` (<4.6.6, critical) and
      `cross-spawn` (high); 18 total including dev-only. Approve an upgrade phase? `zod` 3→4
      is a major version.

### Scope of upcoming phases
- [ ] **Lint debt:** 49 suppressed errors in `frontend-v2` (`eslint-suppressions.json`).
      Approve a phase to fix them?
- [ ] **Docs cleanup:** README still describes Milestone 0.1 and `frontend/`; developer
      guide says migration head `0011` (it's `0016`); GE-001 links are broken absolute paths;
      ADR-0010 describes the retired Next.js frontend. Approve a docs phase?
- [ ] **GE-005 open questions:**
      - Delete `frontend/` (Next.js), or keep it one release behind a compose profile?
      - Story precedence: should the admin-edited `event.story` override the pack's description
        on the dashboard?
      - Is one experience pack per event needed for the next real event, or is one per build
        enough for now?
- [ ] **Dev tunnel origin:** `https://j9gx0tsg-3001.inc1.devtunnels.ms` is hard-coded in
      CORS settings and `frontend-v2/src/lib/api.ts`. Still needed?

## In progress (Claude)

- Waiting for your decisions on the three T.2 findings (next phase).

## Done

- Phase 1: pages no longer mount twice after navigation (typed input was discarded). Fixed in
  `App.tsx`; guarded by `src/App.test.tsx` and an E2E regression test.
- Testing policy, documentation rules, and standing permissions in `CLAUDE.md`.
- Test foundation milestone (T.1–T.6): backend unit + integration suites, frontend Vitest
  suite, Playwright E2E, GitHub Actions CI. Pushed as `test/foundation`.
