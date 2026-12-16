/**
 * Applies an event's experience document to a built-in pack (ADR-0014).
 *
 * Only fields that already exist in the base pack can be overridden, and only with
 * non-empty strings, so a document from the server can never add structure, remove required
 * text, or break a template the UI relies on. Unknown keys and unknown theme ids are ignored.
 */

import { THEME_REGISTRY } from '@/lib/theme';

import type { ExperienceDocument } from '@/lib/api';
import type { RawExperiencePack } from './types';

type StringRecord = Record<string, unknown>;

function isFilled(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Copy `overrides[key]` onto `base[key]` for every key `base` already has as a string. */
function mergeStrings<T extends object>(base: T, overrides: object | undefined): T {
  if (!overrides) return base;
  const result: StringRecord = { ...(base as StringRecord) };
  for (const [key, value] of Object.entries(overrides)) {
    if (typeof result[key] === 'string' && Object.hasOwn(result, key) && isFilled(value)) result[key] = value;
  }
  return result as T;
}

/** Set `ui` text by dotted key (`login.welcomeTitle`), only where the base has a string. */
function mergeUi<T extends object>(base: T, overrides: Record<string, string> | undefined): T {
  if (!overrides) return base;
  const result = structuredClone(base) as StringRecord;
  for (const [path, value] of Object.entries(overrides)) {
    if (!isFilled(value)) continue;
    const keys = path.split('.');
    const last = keys.pop()!;
    let node: unknown = result;
    for (const key of keys) {
      node = node && typeof node === 'object' && Object.hasOwn(node, key) ? (node as StringRecord)[key] : undefined;
    }
    if (
      node && typeof node === 'object' && Object.hasOwn(node, last)
      && typeof (node as StringRecord)[last] === 'string'
    ) {
      (node as StringRecord)[last] = value;
    }
  }
  return result as T;
}

export function applyExperience(
  base: Readonly<RawExperiencePack>,
  experience: ExperienceDocument | null | undefined,
): RawExperiencePack {
  if (!experience) return base as RawExperiencePack;
  const themeId =
    experience.themeId && THEME_REGISTRY[experience.themeId] ? experience.themeId : base.manifest.themeId;
  return {
    ...base,
    manifest: { ...base.manifest, themeId },
    story: mergeStrings(base.story, experience.story),
    branding: mergeStrings(base.branding, experience.branding),
    terminology: mergeStrings(base.terminology, experience.terminology),
    ui: mergeUi(base.ui, experience.ui),
  };
}
