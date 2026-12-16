/**
 * Runtime Experience Loader (GE-004.1)
 *
 * Statically loads the active Experience Pack, validates schema integrity,
 * verifies theme registry registration, and exports an immutable raw pack.
 */

import { THEME_REGISTRY } from '@/lib/theme';
import {
  type ExperienceManifest,
  type RawAssetsModule,
  type RawBrandingModule,
  type RawExperiencePack,
  type RawStoryModule,
  type RawTerminologyModule,
  type RawUiModule,
} from './types';
import { deepFreeze } from './formatter';

import spiderManifest from './spider/manifest.json';
import spiderBranding from './spider/branding.json';
import spiderStory from './spider/story.json';
import spiderTerminology from './spider/terminology.json';
import spiderUi from './spider/ui.json';
import spiderAssets from './spider/assets.json';

/**
 * Validates the integrity of an experience pack. Exported so the rules can be unit tested
 * against deliberately broken packs.
 */
export function validateExperiencePack(pack: RawExperiencePack): void {
  const { manifest, branding, story, terminology, ui } = pack;

  if (!manifest || !manifest.id || !manifest.version || !manifest.schemaVersion) {
    throw new Error(
      `[ExperienceLoader] Invalid manifest in experience pack: ${manifest?.id || 'unknown'}`
    );
  }

  if (manifest.schemaVersion !== '1.0') {
    console.warn(
      `[ExperienceLoader] Warning: schemaVersion '${manifest.schemaVersion}' in pack '${manifest.id}' may differ from runtime expectations.`
    );
  }

  if (!THEME_REGISTRY[manifest.themeId]) {
    console.warn(
      `[ExperienceLoader] Warning: themeId '${manifest.themeId}' specified in pack '${manifest.id}' is not registered in THEME_REGISTRY. Default fallback will be used.`
    );
  }

  if (!branding.aiName || !branding.companyName) {
    throw new Error(
      `[ExperienceLoader] Branding module missing required fields in pack: ${manifest.id}`
    );
  }

  if (!story.title || !story.description) {
    throw new Error(
      `[ExperienceLoader] Story module missing required fields in pack: ${manifest.id}`
    );
  }

  if (!terminology.tier || !terminology.hint) {
    throw new Error(
      `[ExperienceLoader] Terminology module missing required fields in pack: ${manifest.id}`
    );
  }

  if (!ui.tier || !ui.login || !ui.dashboard || !ui.leaderboard || !ui.profile) {
    throw new Error(
      `[ExperienceLoader] UI module missing required sections in pack: ${manifest.id}`
    );
  }
}

/**
 * Builds and validates the active raw experience pack snapshot.
 */
function loadActiveExperiencePack(): Readonly<RawExperiencePack> {
  const rawPack: RawExperiencePack = {
    manifest: spiderManifest as ExperienceManifest,
    branding: spiderBranding as RawBrandingModule,
    story: spiderStory as RawStoryModule,
    terminology: spiderTerminology as RawTerminologyModule,
    ui: spiderUi as RawUiModule,
    assets: spiderAssets as RawAssetsModule,
  };

  validateExperiencePack(rawPack);
  return deepFreeze(rawPack);
}

export const activeExperiencePack = loadActiveExperiencePack();
