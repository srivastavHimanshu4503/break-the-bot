/**
 * Helpers for editing an event's experience document in the admin UI (ADR-0014).
 *
 * The editor keeps a draft document where any field may be an empty string. Before saving,
 * `cleanExperience` drops empty text and empty sections, so a field left blank falls back to
 * the base pack, and a document with nothing in it is sent as null (the default pack).
 */

import type { ExperienceDocument } from '@/lib/api';

import { activeExperiencePack } from './loader';
import type { RawExperiencePack } from './types';

/** Built-in base packs an event can start from. */
export const BUILT_IN_PACKS: readonly { id: string; name: string; pack: Readonly<RawExperiencePack> }[] = [
  { id: activeExperiencePack.manifest.id, name: activeExperiencePack.manifest.name, pack: activeExperiencePack },
];

export function basePackFor(id: string | undefined): Readonly<RawExperiencePack> {
  return (BUILT_IN_PACKS.find((p) => p.id === id) ?? BUILT_IN_PACKS[0]).pack;
}

export interface UiField {
  /** Dotted key, e.g. `login.welcomeTitle`. */
  key: string;
  /** Top-level screen, e.g. `login`. */
  section: string;
  /** The base pack's text, shown as the placeholder. */
  base: string;
  /** Placeholders such as `{points}` the text must keep. */
  placeholders: string[];
}

/** Every editable screen text in a pack, in pack order. */
export function uiFields(pack: Readonly<RawExperiencePack>): UiField[] {
  const fields: UiField[] = [];
  const walk = (node: unknown, path: string[]) => {
    if (typeof node === 'string') {
      fields.push({
        key: path.join('.'),
        section: path[0],
        base: node,
        placeholders: node.match(/\{\w+\}/g) ?? [],
      });
    } else if (node && typeof node === 'object') {
      for (const [key, child] of Object.entries(node)) walk(child, [...path, key]);
    }
  };
  walk(pack.ui, []);
  return fields;
}

function cleanStrings<T extends Record<string, string | undefined>>(section: T | undefined): T | undefined {
  if (!section) return undefined;
  const kept = Object.fromEntries(
    Object.entries(section)
      .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
      .filter(([, value]) => typeof value === 'string' && value.length > 0),
  ) as T;
  return Object.keys(kept).length ? kept : undefined;
}

/** The document to save: blank text and empty sections removed; null when nothing is set. */
export function cleanExperience(draft: ExperienceDocument | null | undefined): ExperienceDocument | null {
  if (!draft) return null;
  const doc: ExperienceDocument = {
    basePack: draft.basePack || undefined,
    themeId: draft.themeId || undefined,
    story: cleanStrings(draft.story),
    branding: cleanStrings(draft.branding),
    terminology: cleanStrings(draft.terminology),
    ui: cleanStrings(draft.ui),
    prologueSlides: draft.prologueSlides?.length
      ? draft.prologueSlides.map((slide) => ({ title: slide.title.trim(), image: slide.image }))
      : undefined,
  };
  const entries = Object.entries(doc).filter(([, value]) => value !== undefined);
  return entries.length ? (Object.fromEntries(entries) as ExperienceDocument) : null;
}

/** Problems that would make the backend refuse the document, in words an admin can act on. */
export function experienceProblems(doc: ExperienceDocument | null, pack: Readonly<RawExperiencePack>): string[] {
  if (!doc) return [];
  const problems: string[] = [];
  doc.prologueSlides?.forEach((slide, index) => {
    if (!slide.title) problems.push(`Slide ${index + 1} needs a title.`);
  });
  if ((doc.prologueSlides?.length ?? 0) > MAX_SLIDES) problems.push(`At most ${MAX_SLIDES} slides.`);
  const byKey = new Map(uiFields(pack).map((field) => [field.key, field]));
  for (const [key, text] of Object.entries(doc.ui ?? {})) {
    const missing = (byKey.get(key)?.placeholders ?? []).filter((p) => !text.includes(p));
    if (missing.length) problems.push(`"${key}" must keep ${missing.join(', ')}.`);
  }
  return problems;
}

export const MAX_SLIDES = 12;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/** Why a chosen file can't be uploaded, or null when it can. */
export function imageFileProblem(file: File): string | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return 'Choose a PNG, JPEG or WebP image.';
  if (file.size > MAX_IMAGE_BYTES) return 'Images must be at most 2 MB.';
  return null;
}
