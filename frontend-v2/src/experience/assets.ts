/**
 * Local asset provider (GE-004 section 10, stage 1).
 *
 * Packs name their files by path under `src/assets/` (in `assets.json`); this module turns a
 * path into the bundled, content-hashed URL. Pages and components never import pack files
 * directly, so a pack's files can change without touching code.
 */

import type { RawAssetsModule, RawExperiencePack } from './types';

// Every bundled asset, keyed by its path relative to src/assets (e.g. "spider/event-intro-1.png").
const bundled = import.meta.glob<string>('/src/assets/**/*.{png,jpg,jpeg,webp,svg,glb}', {
  eager: true,
  query: '?url',
  import: 'default',
});
const BY_PATH = new Map(Object.entries(bundled).map(([file, url]) => [file.replace(/^\/src\/assets\//, ''), url]));

/** The URL of a bundled asset, or undefined when no such file is bundled. */
export function findAsset(path: string): string | undefined {
  return BY_PATH.get(path);
}

/** The URL of a bundled asset; throws when the file does not exist. */
export function resolveAsset(path: string): string {
  const url = findAsset(path);
  if (!url) throw new Error(`[AssetProvider] No bundled asset at src/assets/${path}`);
  return url;
}

/** Every path a pack's assets module refers to. */
export function referencedAssetPaths(assets: RawAssetsModule): string[] {
  return [...assets.introSlides.map((slide) => slide.image), assets.models.idBadge3D, assets.models.lanyardBand];
}

export interface PrologueSlide {
  title: string;
  image: string;
}

/** A pack's bundled prologue slides, with resolved image URLs. */
export function packSlides(pack: Readonly<RawExperiencePack>): readonly PrologueSlide[] {
  return pack.assets.introSlides.map((slide) => ({ title: slide.title, image: resolveAsset(slide.image) }));
}

/** A pack's 3D badge model and lanyard band texture, as URLs. */
export function packModels(pack: Readonly<RawExperiencePack>): { idBadge3D: string; lanyardBand: string } {
  return {
    idBadge3D: resolveAsset(pack.assets.models.idBadge3D),
    lanyardBand: resolveAsset(pack.assets.models.lanyardBand),
  };
}
