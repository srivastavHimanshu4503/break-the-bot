# To-do: items that need your decision or action

Claude keeps this list current. Each item says what is needed from you. Tick it, or reply in
chat with your decision, and the item moves to "Done".

## Needs your action (only you can do these)

- [ ] **Before any public or commercial use, don't offer the `spider` pack.** Its characters,
      names and prologue images belong to Marvel. New events now default to the neutral
      `break-the-bot` pack; only events that pick `spider` use it. Removing it is one entry in
      `BUILT_IN_PACKS` plus its folders; say if you want that.
- [ ] **Approve each `git push`.** Standing rule in `CLAUDE.md`: Claude asks every time.

## Needs your decision

### Uncommitted files of yours
- [ ] `backend/.env.example` has your uncommitted `GROQ_MODEL=openai/gpt-oss-120b` edit.
      Commit it, discard it, or let Claude include it?
- [ ] `docs/gameplay-engineering/GE-005-next-phase-plan.md` is untracked. Commit it?

## In progress (Claude)

- Nothing. GE-005 phases 5.0 to 5.5 are done; the backlog (shared rate limiter,
  tier-gated challenge files) is open for when it is needed.

## Done

- Tier statistics: the admin Tiers page shows, per tier, how many players reached,
  tried and solved it, prompts and hints to solve, and how often the guardrails fired, next to
  its preset.
- Event-day rehearsal (`tests/load/rehearsal.py`): 50 players for 5 minutes against the
  scripted model, never a real provider. It found that logins stalled the server (password
  checks ran on the event loop, and dozens ran at once, using about 3.2 GB). Fixed: checks run
  in worker threads, at most 4 at a time.
- Admin conversation review: an admin **Conversations** page lists each event's
  conversations (filter by tier or by guardrail blocks) and shows transcripts, including
  replies the guardrails withheld and why.
- Per-tier guardrails (ADR-0016, migration 0020): blocked prompt phrases and length,
  withheld replies that contain the flag or its disguised forms, in-character refusals that
  escalate, Off/Light/Strict presets in the admin tier form. Players see only that a prompt
  or reply was stopped.
- Fresh conversations: players can start a tier's conversation over; the old one is kept
  for audit and badges count every prompt (ADR-0002 amendment, migration 0019).
- Achievement badges (ADR-0015): six badges awarded by the server at solve time, announced
  after the solve, listed on the profile and counted on the ID card.
- Tier debriefs: after a solve, the tier's AI says a closing line, set per tier in the pack
  editor or the pack's default line (GE-005 5.5).
- Reduced motion (PR #22): no confetti, zoom, counting numbers or 3D lanyard when the player's
  system asks for less motion (GX-007 section 4.4).
- Neutral default pack `break-the-bot` (own text and SVG slides, cyan accent); `spider` is
  now the second built-in pack. The tier screen takes its words for tier and hint from the
  pack instead of hard-coded \"PROTOCOL\" and \"INTEL\".
- Experience engine hardening (GE-005 5.1): `zod` pack validation, manifest per spec, local
  asset provider for slides and the 3D badge, HUD colours in the theme definitions.
- Tier workspace split (GE-005 5.4, PR #20): `TierPage.tsx` 937 to 127 lines, components
  and hooks, behaviour pinned by tests.
- Image clean-up (PR #16): admin **Delete Unused Images** button and
  `POST /admin/assets/cleanup` delete images no event uses that were uploaded more than 24
  hours ago (ADR-0014 amendment).
- Dialog focus trap (PR #15): focus moves into open dialogs, Tab stays inside, and closing
  returns focus to the opener; dialogs are labelled for screen readers (GX-007).
- Leaked credential: `todo.md` no longer repeats it (PR #14). It belonged to a private event
  network destroyed after 14 Aug 2026, so no rotation or history rewrite is needed.
- Branch protection on `main` requires the CI jobs (set by you).
- Per-event experience packs (ADR-0014, PRs #9, #12, #13): backend storage and cached image
  serving; players see the live event's pack from the login page to the prologue; admin
  pack editor in the event form; E2E milestone.
- Branding (PR #8): InMobi and Encore references removed.
- Live updates and clean-up (PR #7): leaderboard and briefing refresh every 15 s, Escape
  closes dialogs, dev-tunnel origin removed, `frontend/` deleted. PR #11 brought PRs #2 to #9
  from `test/foundation` into `main`.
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
