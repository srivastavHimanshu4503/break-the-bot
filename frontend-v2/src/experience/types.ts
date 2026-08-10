/**
 * Experience Pack Types & Schema Definitions (GE-004.1)
 */

export interface ExperienceManifest {
  $schema?: string;
  id: string;
  name: string;
  version: string;
  schemaVersion: string;
  minimumFrontendVersion?: string;
  themeId: string;
  description?: string;
  author?: string;
  modules: {
    branding: string;
    story: string;
    terminology: string;
    ui: string;
    assets: string;
  };
}

export interface RawBrandingModule {
  aiName: string;
  companyName: string;
  organizationName: string;
  supportName: string;
  playerTitle: string;
  targetAiSysLabel: string;
}

export interface RawTerminologyModule {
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

export interface RawStoryModule {
  title: string;
  subtitle: string;
  description: string;
  prologueTitle: string;
}

export interface RawUiModule {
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
    cooldownNotice: string;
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
    revealHintButton: string;
    revealingHintButton: string;
    hintPenaltyAppliedNotice: string;
    hintPenaltyNotice: string;
    hintAlreadyRevealedNotice: string;
    hintDecryptedSuccessNotice: string;
    lockedHintToastNotice: string;
    noHintsMessage: string;
    flagAcceptedMessage: string;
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

export interface RawAssetsModule {
  branding: {
    primaryLogo: string;
    secondaryLogo?: string;
    favicon?: string;
  };
  backgrounds?: {
    dashboard?: string;
    tier?: string;
  };
  avatars?: {
    primaryAI?: string;
    systemBot?: string;
  };
  introSlides?: string[];
  models?: {
    idBadge3D?: string;
  };
  videos?: {
    prologueTeaser?: string;
  };
}

export interface RawExperiencePack {
  manifest: ExperienceManifest;
  branding: RawBrandingModule;
  story: RawStoryModule;
  terminology: RawTerminologyModule;
  ui: RawUiModule;
  assets: RawAssetsModule;
}
