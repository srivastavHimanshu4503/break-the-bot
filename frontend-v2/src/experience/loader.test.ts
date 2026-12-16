import { afterEach, describe, expect, it, vi } from 'vitest';

import { THEME_REGISTRY } from '@/lib/theme';

import {
  BUILT_IN_PACKS,
  DEFAULT_PACK_ID,
  EXPERIENCE_ENGINE_VERSION,
  activeExperiencePack,
  basePackFor,
  validateExperiencePack,
} from './loader';
import type { RawExperiencePack } from './types';

/** A deep, mutable copy of the real pack, so each test can break exactly one thing. */
function packCopy(): RawExperiencePack {
  return structuredClone(activeExperiencePack) as RawExperiencePack;
}

describe('activeExperiencePack', () => {
  it('defaults to the neutral Break the Bot pack, with spider as a second built-in pack', () => {
    expect(DEFAULT_PACK_ID).toBe('break-the-bot');
    expect(activeExperiencePack.manifest.id).toBe('break-the-bot');
    expect(BUILT_IN_PACKS.map((pack) => pack.manifest.id)).toEqual(['break-the-bot', 'spider']);
    expect(activeExperiencePack.manifest.schemaVersion).toBe('1.0');
  });

  it('finds a built-in pack by id and falls back to the default', () => {
    expect(basePackFor('spider').manifest.id).toBe('spider');
    expect(basePackFor('no-such-pack')).toBe(activeExperiencePack);
    expect(basePackFor(undefined)).toBe(activeExperiencePack);
  });

  it.each(['break-the-bot', 'spider'])('the %s pack passes validation', (id) => {
    expect(() => validateExperiencePack(structuredClone(basePackFor(id)) as RawExperiencePack)).not.toThrow();
  });

  it('the default pack has no third-party characters', () => {
    const text = JSON.stringify(activeExperiencePack).toLowerCase();

    for (const word of ['spider', 'marvel', 'oscorp', 'shield', 'venom']) {
      expect(text).not.toContain(word);
    }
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

describe('validateExperiencePack: schema rules (zod)', () => {
  it.each([
    ['a blank screen text', (p: RawExperiencePack) => { p.ui.login.welcomeTitle = '   '; }, /UI module missing required sections or text.*login\.welcomeTitle/],
    ['a missing metric label', (p: RawExperiencePack) => { delete (p.ui.dashboard.metrics as Partial<typeof p.ui.dashboard.metrics>).rank; }, /UI module.*dashboard\.metrics\.rank/],
    ['a blank organisation name', (p: RawExperiencePack) => { p.branding.organizationName = ''; }, /Branding module.*organizationName/],
    ['a version that is not semver', (p: RawExperiencePack) => { p.manifest.version = 'one'; }, /Invalid manifest.*version/],
    ['an id that is not a slug', (p: RawExperiencePack) => { p.manifest.id = 'Spider Pack'; }, /Invalid manifest/],
    ['no prologue slides', (p: RawExperiencePack) => { p.assets.introSlides = []; }, /Assets module invalid.*introSlides/],
    ['a slide without a title', (p: RawExperiencePack) => { p.assets.introSlides[0].title = ''; }, /Assets module invalid.*introSlides\.0\.title/],
  ])('rejects %s', (_case, breakIt, message) => {
    const pack = packCopy();
    breakIt(pack);

    expect(() => validateExperiencePack(pack)).toThrow(message);
  });

  it('rejects a pack that names files that are not bundled', () => {
    const pack = packCopy();
    pack.assets.introSlides[1].image = 'spider/missing.png';
    pack.assets.models.idBadge3D = 'lanyard/missing.glb';

    expect(() => validateExperiencePack(pack)).toThrow(
      "names files that are not bundled: spider/missing.png, lanyard/missing.glb",
    );
  });

  it('rejects a pack that needs a newer frontend, and accepts one that fits', () => {
    const pack = packCopy();
    pack.manifest.minimumFrontendVersion = '99.0.0';
    expect(() => validateExperiencePack(pack)).toThrow(`needs frontend 99.0.0; this frontend is ${EXPERIENCE_ENGINE_VERSION}`);

    pack.manifest.minimumFrontendVersion = EXPERIENCE_ENGINE_VERSION;
    expect(() => validateExperiencePack(pack)).not.toThrow();
  });

  it('the bundled manifest follows the GE-004 spec', () => {
    expect(activeExperiencePack.manifest.minimumFrontendVersion).toBe(EXPERIENCE_ENGINE_VERSION);
    expect(Object.values(activeExperiencePack.manifest.modules)).toEqual([
      './branding.json', './story.json', './terminology.json', './ui.json', './assets.json',
    ]);
  });
});
