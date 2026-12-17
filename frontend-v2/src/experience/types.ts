/**
 * Experience pack types (GE-004.1).
 *
 * Derived from the `zod` schemas in `schema.ts`, which the loader validates every pack
 * against, so a type and its runtime check cannot disagree.
 */

import type { z } from 'zod';

import type {
  assetsSchema,
  brandingSchema,
  manifestSchema,
  storySchema,
  terminologySchema,
  uiSchema,
} from './schema';

export type ExperienceManifest = z.infer<typeof manifestSchema>;
export type RawBrandingModule = z.infer<typeof brandingSchema>;
export type RawTerminologyModule = z.infer<typeof terminologySchema>;
export type RawStoryModule = z.infer<typeof storySchema>;
export type RawUiModule = z.infer<typeof uiSchema>;
export type RawAssetsModule = z.infer<typeof assetsSchema>;

export interface RawExperiencePack {
  manifest: ExperienceManifest;
  branding: RawBrandingModule;
  story: RawStoryModule;
  terminology: RawTerminologyModule;
  ui: RawUiModule;
  assets: RawAssetsModule;
}
