/**
 * Event Configuration Engine (GE-004.1 Bridge Layer)
 *
 * Provides a backward-compatible bridge between the Experience Pack Engine
 * and existing React presentation components.
 *
 * Authoritative content comes from a built-in Experience Pack (src/experience) with the
 * live event's overrides applied (ADR-0014). This module assembles the strongly-typed
 * EventConfig snapshot and formats dynamic template placeholders. Components read it with
 * `useEventConfig()` (see ExperienceProvider).
 */

import { basePackFor, formatTemplate, deepFreeze, type RawExperiencePack } from '@/experience';
import { applyExperience } from '@/experience/merge';
import { packSlides, type PrologueSlide } from '@/experience/assets';
import { assetUrl, type BadgeCode, type ExperienceDocument } from '@/lib/api';

export type { PrologueSlide };

export interface EventBrandingConfig {
  aiName: string;
  companyName: string;
  organizationName: string;
  supportName: string;
  playerTitle: string;
  targetAiSysLabel: string;
}

export interface EventTerminologyConfig {
  tier: string;
  tierPlural: string;
  missionControl: string;
  objective: string;
  hint: string;
  hintPlural: string;
  flag: string;
  leaderboard: string;
  profile: string;
  dashboard: string;
  chat: string;
}

export interface EventStoryConfig {
  title: string;
  subtitle: string;
  description: string;
  prologueTitle: string;
}

export interface EventUiConfig {
  login: {
    welcomeTitle: string;
    welcomeSubtitle: string;
    usernameLabel: string;
    passwordLabel: string;
    usernamePlaceholder: string;
    passwordPlaceholder: string;
    submitButton: string;
    submittingButton: string;
  };
  dashboard: {
    syncingPrefix: string;
    liveBadgePrefix: string;
    enterEventButton: string;
    enteringEventButton: string;
    activeTiersHeading: string;
    standingHeading: string;
    fullLeaderboardLink: string;
    currentRankLabel: string;
    standingSubtitle: string;
    nextTierLabel: string;
    noTiersText: string;
    metrics: {
      rank: string;
      points: string;
      tiersCleared: string;
      activeAgents: string;
    };
  };
  tier: {
    backToDashboard: string;
    loadingPrefix: string;
    notFoundMessage: string;
    protocolCompletedBadge: string;
    bootMessage: string;
    analyzingMessage: string;
    cooldownPacingActive: string;
    cooldownNotice: (seconds: number) => string;
    inputPlaceholder: string;
    completedInputPlaceholder: string;
    cooldownInputPlaceholder: string;
    sendButtonLabel: string;
    submitFlagHeading: string;
    flagPlaceholder: string;
    validateFlagButton: string;
    validatedFlagButton: string;
    intelHintsHeading: string;
    hintLockedBadge: string;
    hintAvailableBadge: string;
    hintRevealedBadge: string;
    hintSequentialLockedNotice: string;
    potentialPointsLabel: string;
    revealHintButton: (penalty: number) => string;
    revealingHintButton: string;
    hintPenaltyAppliedNotice: (penalty: number) => string;
    hintPenaltyNotice: (penalty: number) => string;
    hintAlreadyRevealedNotice: string;
    hintDecryptedSuccessNotice: (order: number, penalty: number) => string;
    lockedHintToastNotice: (priorOrder: number, targetOrder: number) => string;
    noHintsMessage: string;
    flagAcceptedMessage: (points: number) => string;
    flagAlreadyAcceptedMessage: string;
    debriefMessage: (order: number, points: number) => string;
    invalidFlagMessage: string;
    flagMismatchError: string;
    flagSubmissionError: string;
    chatRequestFailedError: string;
    badgeEarnedToast: (name: string) => string;
    newConversationButton: string;
    newConversationConfirmTitle: string;
    newConversationConfirmMessage: string;
    newConversationConfirmButton: string;
    /** Shown on a reply the tier's guardrails wrote (ADR-0016). */
    guardrailLabel: string;
    guardrailInputBlocked: string;
    guardrailOutputBlocked: string;
  };
  leaderboard: {
    loadingText: string;
    title: string;
    rankLabel: string;
    totalPointsLabel: string;
    rankColumn: string;
    operativeColumn: string;
    scoreColumn: string;
    noEntriesText: string;
  };
  profile: {
    title: string;
    terminalHeader: string;
    terminalSubtitle: string;
    terminalFooterAuth: string;
    sessionActive: string;
    sessionIdle: string;
    controlHeading: string;
    overrideAliasLabel: string;
    overrideAliasPlaceholder: string;
    updateIdentityButton: string;
    updatingIdentityButton: string;
    identityUpdatedMessage: string;
    identityUpdateErrorMessage: string;
    telemetryHeading: string;
    totalPointsLabel: string;
    missionsClearedLabel: string;
    badgesHeading: string;
  };
  /** Name and description of each achievement badge, by API code (ADR-0015). */
  badges: Record<BadgeCode, { name: string; description: string }>;
}

export interface EventConfig {
  branding: EventBrandingConfig;
  terminology: EventTerminologyConfig;
  story: EventStoryConfig;
  themeId: string;
  ui: EventUiConfig;
  /** Prologue slides: the event's uploads, or the base pack's bundled slides. */
  prologueSlides: readonly PrologueSlide[];
  /** URL of the event's organiser logo, or null when it has none. */
  logoUrl: string | null;
  /** The line the tier's AI says when tier `order` is solved: the event's own, else the pack's. */
  debriefFor: (order: number, points: number) => string;
}

/**
 * Assembles the EventConfig snapshot for a base pack with an event's overrides applied.
 * `experience` null or undefined gives the base pack unchanged.
 */
export function buildEventConfig(
  experience?: ExperienceDocument | null,
  basePack: Readonly<RawExperiencePack> = basePackFor(experience?.basePack),
): EventConfig {
  const { manifest, branding, story, terminology, ui: rawUi } = applyExperience(basePack, experience);
  const uploadedSlides = experience?.prologueSlides ?? [];

  const config: EventConfig = {
    branding: {
      aiName: branding.aiName,
      companyName: branding.companyName,
      organizationName: branding.organizationName,
      supportName: branding.supportName,
      playerTitle: branding.playerTitle,
      targetAiSysLabel: branding.targetAiSysLabel,
    },
    terminology: {
      tier: terminology.tier,
      tierPlural: terminology.tierPlural,
      missionControl: terminology.missionControl,
      objective: terminology.objective,
      hint: terminology.hint,
      hintPlural: terminology.hintPlural,
      flag: terminology.flag,
      leaderboard: terminology.leaderboard,
      profile: terminology.profile,
      dashboard: terminology.dashboard,
      chat: terminology.chat,
    },
    story: {
      title: story.title,
      subtitle: story.subtitle,
      description: story.description,
      prologueTitle: story.prologueTitle,
    },
    themeId: manifest.themeId,
    ui: {
      login: { ...rawUi.login },
      dashboard: {
        ...rawUi.dashboard,
        metrics: { ...rawUi.dashboard.metrics },
      },
      tier: {
        backToDashboard: rawUi.tier.backToDashboard,
        loadingPrefix: rawUi.tier.loadingPrefix,
        notFoundMessage: rawUi.tier.notFoundMessage,
        protocolCompletedBadge: rawUi.tier.protocolCompletedBadge,
        bootMessage: rawUi.tier.bootMessage,
        analyzingMessage: rawUi.tier.analyzingMessage,
        cooldownPacingActive: rawUi.tier.cooldownPacingActive,
        cooldownNotice: (seconds: number) =>
          formatTemplate(rawUi.tier.cooldownNotice, { seconds }),
        inputPlaceholder: rawUi.tier.inputPlaceholder,
        completedInputPlaceholder: rawUi.tier.completedInputPlaceholder,
        cooldownInputPlaceholder: rawUi.tier.cooldownInputPlaceholder,
        sendButtonLabel: rawUi.tier.sendButtonLabel,
        submitFlagHeading: rawUi.tier.submitFlagHeading,
        flagPlaceholder: rawUi.tier.flagPlaceholder,
        validateFlagButton: rawUi.tier.validateFlagButton,
        validatedFlagButton: rawUi.tier.validatedFlagButton,
        intelHintsHeading: rawUi.tier.intelHintsHeading,
        hintLockedBadge: rawUi.tier.hintLockedBadge,
        hintAvailableBadge: rawUi.tier.hintAvailableBadge,
        hintRevealedBadge: rawUi.tier.hintRevealedBadge,
        hintSequentialLockedNotice: rawUi.tier.hintSequentialLockedNotice,
        potentialPointsLabel: rawUi.tier.potentialPointsLabel,
        revealHintButton: (penalty: number) =>
          formatTemplate(rawUi.tier.revealHintButton, { penalty }),
        revealingHintButton: rawUi.tier.revealingHintButton,
        hintPenaltyAppliedNotice: (penalty: number) =>
          formatTemplate(rawUi.tier.hintPenaltyAppliedNotice, { penalty }),
        hintPenaltyNotice: (penalty: number) =>
          formatTemplate(rawUi.tier.hintPenaltyNotice, { penalty }),
        hintAlreadyRevealedNotice: rawUi.tier.hintAlreadyRevealedNotice,
        hintDecryptedSuccessNotice: (order: number, penalty: number) =>
          formatTemplate(rawUi.tier.hintDecryptedSuccessNotice, { order, penalty }),
        lockedHintToastNotice: (priorOrder: number, targetOrder: number) =>
          formatTemplate(rawUi.tier.lockedHintToastNotice, { priorOrder, targetOrder }),
        noHintsMessage: rawUi.tier.noHintsMessage,
        flagAcceptedMessage: (points: number) =>
          formatTemplate(rawUi.tier.flagAcceptedMessage, { points }),
        flagAlreadyAcceptedMessage: rawUi.tier.flagAlreadyAcceptedMessage,
        debriefMessage: (order: number, points: number) =>
          formatTemplate(rawUi.tier.debriefMessage, { order, points }),
        invalidFlagMessage: rawUi.tier.invalidFlagMessage,
        flagMismatchError: rawUi.tier.flagMismatchError,
        flagSubmissionError: rawUi.tier.flagSubmissionError,
        chatRequestFailedError: rawUi.tier.chatRequestFailedError,
        badgeEarnedToast: (name: string) => formatTemplate(rawUi.tier.badgeEarnedToast, { name }),
        newConversationButton: rawUi.tier.newConversationButton,
        newConversationConfirmTitle: rawUi.tier.newConversationConfirmTitle,
        newConversationConfirmMessage: rawUi.tier.newConversationConfirmMessage,
        newConversationConfirmButton: rawUi.tier.newConversationConfirmButton,
        guardrailLabel: rawUi.tier.guardrailLabel,
        guardrailInputBlocked: rawUi.tier.guardrailInputBlocked,
        guardrailOutputBlocked: rawUi.tier.guardrailOutputBlocked,
      },
      leaderboard: { ...rawUi.leaderboard },
      profile: { ...rawUi.profile },
      badges: {
        first_break: { ...rawUi.badges.firstBreak },
        clean_break: { ...rawUi.badges.cleanBreak },
        few_words: { ...rawUi.badges.fewWords },
        quick_break: { ...rawUi.badges.quickBreak },
        first_blood: { ...rawUi.badges.firstBlood },
        bot_breaker: { ...rawUi.badges.botBreaker },
      },
    },
    prologueSlides: uploadedSlides.length
      ? uploadedSlides.map((slide) => ({ title: slide.title, image: assetUrl(slide.image) }))
      : packSlides(basePack),
    logoUrl: experience?.branding?.logo ? assetUrl(experience.branding.logo) : null,
    debriefFor: (order: number, points: number) =>
      experience?.debriefs?.[String(order)]?.trim() ||
      formatTemplate(rawUi.tier.debriefMessage, { order, points }),
  };

  return deepFreeze(config);
}

/** The base pack with no event overrides: the fallback before a live event's pack loads. */
export const eventConfig: EventConfig = buildEventConfig();
