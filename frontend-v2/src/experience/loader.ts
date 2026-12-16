/**
 * Runtime Experience Loader (GE-004.1, GE-005 Phase 5.1)
 *
 * Loads the bundled experience packs, validates every module against its `zod` schema, checks
 * that the pack fits this frontend and that every file it names is bundled, and exports an
 * immutable raw pack. A broken pack fails loudly at startup instead of rendering holes.
 */

import type { z } from 'zod';

import { THEME_REGISTRY } from '@/lib/theme';

import { findAsset, referencedAssetPaths } from './assets';
import { deepFreeze } from './formatter';
import {
  assetsSchema,
  brandingSchema,
  manifestSchema,
  storySchema,
  terminologySchema,
  uiSchema,
} from './schema';
import type { RawExperiencePack } from './types';

import btbManifest from './break-the-bot/manifest.json';
import btbBranding from './break-the-bot/branding.json';
import btbStory from './break-the-bot/story.json';
import btbTerminology from './break-the-bot/terminology.json';
import btbUi from './break-the-bot/ui.json';
import btbAssets from './break-the-bot/assets.json';
import spiderManifest from './spider/manifest.json';
import spiderBranding from './spider/branding.json';
import spiderStory from './spider/story.json';
import spiderTerminology from './spider/terminology.json';
import spiderUi from './spider/ui.json';
import spiderAssets from './spider/assets.json';

/** Version of the pack engine in this frontend. Packs may require a minimum via the manifest. */
export const EXPERIENCE_ENGINE_VERSION = '1.0.0';

function issues(error: z.ZodError): string {
  return error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`).join('; ');
}

function isOlder(version: string, than: string): boolean {
  const a = version.split('.').map(Number);
  const b = than.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}

/**
 * Validates the integrity of an experience pack. Exported so the rules can be unit tested
 * against deliberately broken packs.
 */
export function validateExperiencePack(pack: RawExperiencePack): void {
  const manifest = manifestSchema.safeParse(pack.manifest);
  const id = (pack.manifest as { id?: string } | undefined)?.id || 'unknown';
  if (!manifest.success) {
    throw new Error(`[ExperienceLoader] Invalid manifest in experience pack: ${id} (${issues(manifest.error)})`);
  }
  const { schemaVersion, themeId, minimumFrontendVersion } = manifest.data;

  if (schemaVersion !== '1.0') {
    console.warn(
      `[ExperienceLoader] Warning: schemaVersion '${schemaVersion}' in pack '${id}' may differ from runtime expectations.`
    );
  }
  if (minimumFrontendVersion && isOlder(EXPERIENCE_ENGINE_VERSION, minimumFrontendVersion)) {
    throw new Error(
      `[ExperienceLoader] Pack '${id}' needs frontend ${minimumFrontendVersion}; this frontend is ${EXPERIENCE_ENGINE_VERSION}.`
    );
  }
  if (!THEME_REGISTRY[themeId]) {
    console.warn(
      `[ExperienceLoader] Warning: themeId '${themeId}' specified in pack '${id}' is not registered in THEME_REGISTRY. Default fallback will be used.`
    );
  }

  const modules = [
    ['Branding module missing required fields', brandingSchema, pack.branding],
    ['Story module missing required fields', storySchema, pack.story],
    ['Terminology module missing required fields', terminologySchema, pack.terminology],
    ['UI module missing required sections or text', uiSchema, pack.ui],
    ['Assets module invalid', assetsSchema, pack.assets],
  ] as const;
  for (const [problem, schema, value] of modules) {
    const result = schema.safeParse(value);
    if (!result.success) {
      throw new Error(`[ExperienceLoader] ${problem} in pack: ${id} (${issues(result.error)})`);
    }
  }

  const missing = referencedAssetPaths(pack.assets).filter((path) => !findAsset(path));
  if (missing.length) {
    throw new Error(`[ExperienceLoader] Pack '${id}' names files that are not bundled: ${missing.join(', ')}`);
  }
}

function loadPack(pack: RawExperiencePack): Readonly<RawExperiencePack> {
  validateExperiencePack(pack);
  return deepFreeze(pack);
}

/**
 * Built-in base packs, in the order the admin editor offers them. The first is the default:
 * events without an experience, or with an unknown `basePack`, use it (ADR-0014).
 */
export const BUILT_IN_PACKS: readonly Readonly<RawExperiencePack>[] = [
  loadPack({
    manifest: btbManifest, branding: btbBranding, story: btbStory,
    terminology: btbTerminology, ui: btbUi, assets: btbAssets,
  } as RawExperiencePack),
  loadPack({
    manifest: spiderManifest, branding: spiderBranding, story: spiderStory,
    terminology: spiderTerminology, ui: spiderUi, assets: spiderAssets,
  } as RawExperiencePack),
];

/** The default base pack: neutral "Break the Bot" content with no third-party characters. */
export const activeExperiencePack = BUILT_IN_PACKS[0];
export const DEFAULT_PACK_ID = activeExperiencePack.manifest.id;

/** The built-in pack with this id, or the default pack. */
export function basePackFor(id: string | null | undefined): Readonly<RawExperiencePack> {
  return BUILT_IN_PACKS.find((pack) => pack.manifest.id === id) ?? activeExperiencePack;
}
