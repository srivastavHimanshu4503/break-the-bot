# ADR-0015: Achievement badges are earned at solve time and kept

- **Status:** Accepted.
- **Date:** 2026-12-16.
- **Relates to:** ADR-0003 (event scoping), ADR-0008 (frozen scores), ADR-0011 (flag
  submission), ADR-0014 (experience packs, for badge wording). GE-005 Phase 5.5.

## Context

Players asked for recognition beyond points: a first solve, a solve without hints, a fast or
short solve. Badges must be trustworthy (the browser must not be able to claim one), must not
change the leaderboard, and must be cheap to compute.

## Decision

1. **Six fixed badges**, one of each per participation (player in an event):

   | Code | Earned when |
   |---|---|
   | `first_break` | the player's first solved tier |
   | `clean_break` | a tier solved with no hint revealed (frozen penalty is 0) |
   | `few_words` | a tier solved within 3 prompts in that tier's conversation |
   | `quick_break` | a tier solved within 5 minutes of the player's first prompt to it |
   | `first_blood` | the first player in the event to solve a given tier |
   | `bot_breaker` | every tier of the event solved |

   The thresholds (3 prompts, 5 minutes) are constants in the domain, not per event.
2. **The server awards them inside CompleteTier**, after the completion is recorded and in the
   same transaction, so a solve and its badges are saved together or not at all. The rules are
   a pure domain function (`earned_badges`) over facts the server already stores.
3. **Badges are kept, never recalculated**, like frozen scores (ADR-0008): editing a tier or
   its hints later does not take a badge away. Solves before this change earn none.
4. **Storage:** `participant_badges` (participation, code, the tier whose solve earned it,
   awarded time), unique on (participation, code). Deleting a participation (restart, event
   delete) deletes its badges (`ON DELETE CASCADE`); deleting a tier keeps badges and clears
   their tier (`ON DELETE SET NULL`).
5. **API:** the flag-submit response lists the badges that solve earned (`badges_awarded`);
   `GET /me/progress` lists the player's badges. No new endpoint.
6. **Badges do not affect scores or the leaderboard.** Names and descriptions are pack text
   (`ui.badges.<code>`), so each pack can word them its own way.

## Alternatives considered

- **Compute badges on read from completions and messages.** No table, but every profile view
  would rescan conversations, and badges would change when tiers are edited.
- **Admin-configurable badges and thresholds.** Flexible, but needs an editor and a rules
  language; not needed yet.

## Consequences

- **Simultaneous first solves:** two players solving the same tier at the same instant can
  both see themselves as first and both get `first_blood`. Rare and harmless.
- Adding a badge later is a new code in the enum, a rule, a CHECK constraint migration and
  pack wording.
- **Fresh conversations** (ADR-0002 amendment): `few_words` and `quick_break` count the player's
  prompts across all of a tier's conversations, archived ones included, and time from the very
  first prompt, so starting over cannot earn them.

