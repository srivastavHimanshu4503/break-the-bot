/**
 * Experience pack schemas (GE-004, GE-005 Phase 5.1).
 *
 * One `zod` schema per pack module. The loader validates every bundled pack against them at
 * startup, and the TypeScript types in `types.ts` are derived from them, so the rules and the
 * types cannot drift apart. Every text must be non-empty: a blank string would leave a hole
 * in the UI.
 */

import { z } from 'zod';

const text = z.string().trim().min(1);
const semver = z.string().regex(/^\d+\.\d+\.\d+$/, 'must look like 1.2.3');
/** A path under `src/assets/`, e.g. `spider/event-intro-1.png`. */
const assetPath = z.string().regex(/^[\w-]+(\/[\w.-]+)+$/, 'must be a path under src/assets');

export const manifestSchema = z.object({
  $schema: z.string().optional(),
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'must be a lowercase slug'),
  name: text,
  version: semver,
  schemaVersion: text,
  minimumFrontendVersion: semver.optional(),
  themeId: text,
  description: z.string().optional(),
  author: z.string().optional(),
  modules: z.object({
    branding: text,
    story: text,
    terminology: text,
    ui: text,
    assets: text,
  }),
});

export const brandingSchema = z.object({
  aiName: text,
  companyName: text,
  organizationName: text,
  supportName: text,
  playerTitle: text,
  targetAiSysLabel: text,
});

export const terminologySchema = z.object({
  tier: text,
  tierPlural: text,
  missionControl: text,
  objective: text,
  hint: text,
  hintPlural: text,
  flag: text,
  leaderboard: text,
  profile: text,
  dashboard: text,
  chat: text,
});

export const storySchema = z.object({
  title: text,
  subtitle: text,
  description: text,
  prologueTitle: text,
});

const section = <T extends readonly string[]>(keys: T) =>
  z.object(Object.fromEntries(keys.map((key) => [key, text])) as { [K in T[number]]: typeof text });

export const uiSchema = z.object({
  login: section([
    'welcomeTitle', 'welcomeSubtitle', 'usernameLabel', 'passwordLabel', 'usernamePlaceholder',
    'passwordPlaceholder', 'submitButton', 'submittingButton',
  ] as const),
  dashboard: section([
    'syncingPrefix', 'liveBadgePrefix', 'enterEventButton', 'enteringEventButton', 'activeTiersHeading',
    'standingHeading', 'fullLeaderboardLink', 'currentRankLabel', 'standingSubtitle', 'nextTierLabel',
    'noTiersText',
  ] as const).extend({
    metrics: section(['rank', 'points', 'tiersCleared', 'activeAgents'] as const),
  }),
  tier: section([
    'backToDashboard', 'loadingPrefix', 'notFoundMessage', 'protocolCompletedBadge', 'bootMessage',
    'analyzingMessage', 'cooldownPacingActive', 'cooldownNotice', 'inputPlaceholder',
    'completedInputPlaceholder', 'cooldownInputPlaceholder', 'sendButtonLabel', 'submitFlagHeading',
    'flagPlaceholder', 'validateFlagButton', 'validatedFlagButton', 'intelHintsHeading', 'hintLockedBadge',
    'hintAvailableBadge', 'hintRevealedBadge', 'hintSequentialLockedNotice', 'potentialPointsLabel',
    'revealHintButton', 'revealingHintButton', 'hintPenaltyAppliedNotice', 'hintPenaltyNotice',
    'hintAlreadyRevealedNotice', 'hintDecryptedSuccessNotice', 'lockedHintToastNotice', 'noHintsMessage',
    'flagAcceptedMessage', 'flagAlreadyAcceptedMessage', 'debriefMessage', 'invalidFlagMessage', 'flagMismatchError',
    'flagSubmissionError', 'chatRequestFailedError', 'badgeEarnedToast',
    'newConversationButton', 'newConversationConfirmTitle', 'newConversationConfirmMessage',
    'newConversationConfirmButton', 'guardrailLabel', 'guardrailInputBlocked', 'guardrailOutputBlocked',
  ] as const),
  leaderboard: section([
    'loadingText', 'title', 'rankLabel', 'totalPointsLabel', 'rankColumn', 'operativeColumn', 'scoreColumn',
    'noEntriesText',
  ] as const),
  profile: section([
    'title', 'terminalHeader', 'terminalSubtitle', 'terminalFooterAuth', 'sessionActive', 'sessionIdle',
    'controlHeading', 'overrideAliasLabel', 'overrideAliasPlaceholder', 'updateIdentityButton',
    'updatingIdentityButton', 'identityUpdatedMessage', 'identityUpdateErrorMessage', 'telemetryHeading',
    'totalPointsLabel', 'missionsClearedLabel', 'badgesHeading',
  ] as const),
  /** Name and description of each achievement badge (ADR-0015), keyed like BADGE_UI_KEYS. */
  badges: z.object(
    Object.fromEntries(
      (['firstBreak', 'cleanBreak', 'fewWords', 'quickBreak', 'firstBlood', 'botBreaker'] as const).map(
        (key) => [key, z.object({ name: text, description: text })],
      ),
    ) as Record<'firstBreak' | 'cleanBreak' | 'fewWords' | 'quickBreak' | 'firstBlood' | 'botBreaker',
      z.ZodObject<{ name: typeof text; description: typeof text }>>,
  ),
});

/** Files the pack ships with, by purpose. Paths are resolved by `assets.ts`. */
export const assetsSchema = z.object({
  /** Prologue slides shown when an event uploads none. */
  introSlides: z.array(z.object({ title: text, image: assetPath })).min(1),
  models: z.object({
    /** The 3D ID badge on the profile page. */
    idBadge3D: assetPath,
    /** The texture repeated along the badge's lanyard band. */
    lanyardBand: assetPath,
  }),
});
