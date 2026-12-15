import { afterEach, describe, expect, it, vi } from 'vitest';

import { THEME_REGISTRY } from '@/lib/theme';

import { activeExperiencePack, validateExperiencePack } from './loader';
import type { RawExperiencePack } from './types';

/** A deep, mutable copy of the real pack, so each test can break exactly one thing. */
function packCopy(): RawExperiencePack {
  return structuredClone(activeExperiencePack) as RawExperiencePack;
}

describe('activeExperiencePack', () => {
  it('loads the bundled spider pack', () => {
    expect(activeExperiencePack.manifest.id).toBe('spider');
    expect(activeExperiencePack.manifest.schemaVersion).toBe('1.0');
  });

  it('references a registered theme', () => {
    expect(THEME_REGISTRY[activeExperiencePack.manifest.themeId]).toBeDefined();
  });

  it('is deeply frozen', () => {
    expect(Object.isFrozen(activeExperiencePack)).toBe(true);
    expect(Object.isFrozen(activeExperiencePack.ui.tier)).toBe(true);
  });
});

describe('validateExperiencePack', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('accepts the bundled pack', () => {
    expect(() => validateExperiencePack(packCopy())).not.toThrow();
  });

  it.each([
    ['manifest id', (p: RawExperiencePack) => { p.manifest.id = ''; }, /Invalid manifest/],
    ['manifest version', (p: RawExperiencePack) => { p.manifest.version = ''; }, /Invalid manifest/],
    ['manifest schemaVersion', (p: RawExperiencePack) => { p.manifest.schemaVersion = ''; }, /Invalid manifest/],
    ['branding aiName', (p: RawExperiencePack) => { p.branding.aiName = ''; }, /Branding module/],
    ['branding companyName', (p: RawExperiencePack) => { p.branding.companyName = ''; }, /Branding module/],
    ['story title', (p: RawExperiencePack) => { p.story.title = ''; }, /Story module/],
    ['story description', (p: RawExperiencePack) => { p.story.description = ''; }, /Story module/],
    ['terminology tier', (p: RawExperiencePack) => { p.terminology.tier = ''; }, /Terminology module/],
    ['terminology hint', (p: RawExperiencePack) => { p.terminology.hint = ''; }, /Terminology module/],
  ])('fails loudly when %s is missing', (_field, breakIt, message) => {
    const pack = packCopy();
    breakIt(pack);

    expect(() => validateExperiencePack(pack)).toThrow(message);
  });

  it.each(['tier', 'login', 'dashboard', 'leaderboard', 'profile'] as const)(
    'fails loudly when the ui.%s section is missing',
    (section) => {
      const pack = packCopy();
      delete (pack.ui as Partial<RawExperiencePack['ui']>)[section];

      expect(() => validateExperiencePack(pack)).toThrow(/UI module missing/);
    },
  );

  it('fails when the manifest itself is missing', () => {
    const pack = packCopy();
    (pack as Partial<RawExperiencePack>).manifest = undefined;

    expect(() => validateExperiencePack(pack)).toThrow(/Invalid manifest.*unknown/);
  });

  it('only warns for an unregistered theme, so the default theme can be used', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const pack = packCopy();
    pack.manifest.themeId = 'no-such-theme';

    expect(() => validateExperiencePack(pack)).not.toThrow();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("themeId 'no-such-theme'"));
  });

  it('only warns for an unexpected schema version', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const pack = packCopy();
    pack.manifest.schemaVersion = '2.0';

    expect(() => validateExperiencePack(pack)).not.toThrow();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("schemaVersion '2.0'"));
  });
});
