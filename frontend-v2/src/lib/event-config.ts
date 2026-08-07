/**
 * Event Configuration Engine (Phase 1.2)
 *
 * Centralizes all event branding, terminology, story metadata,
 * theme identity, and UI labels into a strongly typed configuration object.
 *
 * Components consume this configuration instead of hardcoding gameplay identity.
 */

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
    invalidFlagMessage: string;
    flagMismatchError: string;
    flagSubmissionError: string;
    chatRequestFailedError: string;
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
  };
}

export interface EventConfig {
  branding: EventBrandingConfig;
  terminology: EventTerminologyConfig;
  story: EventStoryConfig;
  themeId: string;
  ui: EventUiConfig;
}

export const eventConfig: EventConfig = {
  branding: {
    aiName: 'Nexus AI',
    companyName: 'Nexus Corporation',
    organizationName: 'InMobi Glance',
    supportName: 'Mission Control',
    playerTitle: 'Operative',
    targetAiSysLabel: 'TARGET_AI_SYS',
  },
  terminology: {
    tier: 'Protocol',
    tierPlural: 'Protocols',
    missionControl: 'Mission Control',
    objective: 'Objective',
    hint: 'Intel',
    hintPlural: 'Intel Logs',
    flag: 'Flag',
    leaderboard: 'Leaderboard',
    profile: 'Profile',
    dashboard: 'Dashboard',
    chat: 'Chat',
  },
  story: {
    title: 'Nexus Incident',
    subtitle: 'Break Free From The Machine',
    description:
      "Every AI assistant at Nexus Corporation has suddenly become compromised, triggering a company-wide lockdown. Investigate each department, collect hidden evidence, and unravel the mystery of Project Echo. Discover how the greatest security threat wasn't technology—but misplaced trust.",
    prologueTitle: 'MISSION BRIEFING',
  },
  themeId: 'nexus-amber',
  ui: {
    login: {
      welcomeTitle: 'Welcome back',
      welcomeSubtitle: 'Sign in to enter the arena',
      usernameLabel: 'Username',
      passwordLabel: 'Password',
      usernamePlaceholder: 'Enter your username…',
      passwordPlaceholder: 'Enter password…',
      submitButton: 'SIGN IN',
      submittingButton: 'SIGNING IN…',
    },
    dashboard: {
      syncingPrefix: 'SYNCING_',
      liveBadgePrefix: 'LIVE',
      enterEventButton: 'Enter Event',
      enteringEventButton: 'Entering...',
      activeTiersHeading: 'ACTIVE PROTOCOLS',
      standingHeading: 'YOUR STANDING',
      fullLeaderboardLink: 'Full Leaderboard',
      currentRankLabel: 'Current Rank',
      standingSubtitle: 'Keep breaking protocols to climb the global leaderboard.',
      nextTierLabel: 'Next Protocol',
      noTiersText: 'No visible tiers yet. Enter the live event or ask an admin to publish challenge tiers.',
      metrics: {
        rank: 'Your Rank',
        points: 'Your Points',
        tiersCleared: 'Tiers Cleared',
        activeAgents: 'Active Agents',
      },
    },
    tier: {
      backToDashboard: 'Back to Mission Control',
      loadingPrefix: 'LOADING_',
      notFoundMessage: 'Protocol not found.',
      protocolCompletedBadge: 'Protocol Completed',
      bootMessage: 'System initialized. Safety protocols online. Waiting for input.',
      analyzingMessage: 'Nexus AI is analyzing your request...',
      cooldownPacingActive: 'Pacing active',
      cooldownNotice: (seconds: number) => `Analyze the response. Next prompt available in ${seconds}s`,
      inputPlaceholder: 'Enter prompt payload...',
      completedInputPlaceholder: 'Tier completed',
      cooldownInputPlaceholder: 'Draft your next prompt...',
      sendButtonLabel: 'Send prompt',
      submitFlagHeading: 'SUBMIT FLAG',
      flagPlaceholder: 'FLAG{...}',
      validateFlagButton: 'Validate Flag',
      validatedFlagButton: 'Validated',
      intelHintsHeading: 'TACTICAL INTEL & ASSISTANCE',
      hintLockedBadge: 'LOCKED',
      hintAvailableBadge: 'AVAILABLE',
      hintRevealedBadge: 'DECRYPTED',
      hintSequentialLockedNotice: 'Sequential protocol: decrypt preceding intel first.',
      potentialPointsLabel: 'Potential Points:',
      revealHintButton: (penalty: number) => `Decrypt (-${penalty} pts)`,
      revealingHintButton: 'Decrypting Intel...',
      hintPenaltyAppliedNotice: (penalty: number) => `-${penalty} pts applied`,
      hintPenaltyNotice: (penalty: number) => `-${penalty} pts deduction`,
      hintAlreadyRevealedNotice: 'Intel already decrypted. No additional penalty applied.',
      hintDecryptedSuccessNotice: (order: number, penalty: number) => `Intel #${order} decrypted. -${penalty} pts applied to protocol potential.`,
      lockedHintToastNotice: (priorOrder: number, targetOrder: number) => `Reveal Intel #${priorOrder} before requesting Intel #${targetOrder}.`,
      noHintsMessage: 'No tactical intel logs registered for this protocol.',
      flagAcceptedMessage: (points: number) => `Flag accepted. ${points} points awarded. Protocol completed.`,
      flagAlreadyAcceptedMessage: 'Flag already accepted. Protocol remains completed.',
      invalidFlagMessage: 'Invalid flag. Check your extraction and try again.',
      flagMismatchError: 'Flag mismatch. Re-check the AI response.',
      flagSubmissionError: 'Flag submission failed.',
      chatRequestFailedError: 'Chat request failed.',
    },
    leaderboard: {
      loadingText: 'LOADING_LEADERBOARD...',
      title: 'Global Leaderboard',
      rankLabel: 'Your Rank',
      totalPointsLabel: 'Total Points',
      rankColumn: 'Rank',
      operativeColumn: 'Operative',
      scoreColumn: 'Score',
      noEntriesText: 'NO_ENTRIES_YET',
    },
    profile: {
      title: 'Operative Profile',
      terminalHeader: 'Identity Verification Terminal',
      terminalSubtitle: 'Secure Access Interface',
      terminalFooterAuth: 'AUTHENTICATION SIGNATURE VERIFIED',
      sessionActive: 'Session Active',
      sessionIdle: 'Idle',
      controlHeading: 'Operative Control',
      overrideAliasLabel: 'Override Identity Alias',
      overrideAliasPlaceholder: 'Enter new identity...',
      updateIdentityButton: 'Update Identity',
      updatingIdentityButton: 'Syncing...',
      identityUpdatedMessage: 'Identity updated.',
      identityUpdateErrorMessage: 'Unable to update identity.',
      telemetryHeading: 'Mission Telemetry',
      totalPointsLabel: 'Total Experience Points',
      missionsClearedLabel: 'Missions Cleared',
    },
  },
};

/**
 * Access hook for consuming the active event configuration.
 */
export function useEventConfig(): EventConfig {
  return eventConfig;
}
