import { describe, expect, it } from 'vitest';

import {
  BUILT_IN_PACKS,
  MAX_IMAGE_BYTES,
  MAX_SLIDES,
  basePackFor,
  cleanExperience,
  experienceProblems,
  imageFileProblem,
  isDebriefTier,
  uiFields,
} from './editing';
import { activeExperiencePack as base } from './loader';

const IMAGE = 'a'.repeat(64);

describe('cleanExperience', () => {
  it('drops blank text and empty sections', () => {
    expect(
      cleanExperience({
        basePack: 'spider',
        themeId: '',
        story: { title: '  Jungle Run ', subtitle: '   ' },
        branding: { aiName: '' },
        terminology: {},
        ui: { 'login.welcomeTitle': 'Hi', 'login.submitButton': '' },
        prologueSlides: [],
      }),
    ).toEqual({ basePack: 'spider', story: { title: 'Jungle Run' }, ui: { 'login.welcomeTitle': 'Hi' } });
  });

  it('returns null when nothing is set', () => {
    expect(cleanExperience({ story: { title: '' }, prologueSlides: [] })).toBeNull();
    expect(cleanExperience(null)).toBeNull();
  });

  it('keeps slides in order and trims their titles', () => {
    expect(cleanExperience({ prologueSlides: [{ title: ' One ', image: IMAGE }, { title: 'Two', image: IMAGE }] }))
      .toEqual({ prologueSlides: [{ title: 'One', image: IMAGE }, { title: 'Two', image: IMAGE }] });
  });
});

describe('experienceProblems', () => {
  it('flags untitled slides, too many slides and lost placeholders', () => {
    const slides = Array.from({ length: MAX_SLIDES + 1 }, (_, i) => ({ title: i === 0 ? '' : 'S', image: IMAGE }));

    const problems = experienceProblems(
      { prologueSlides: slides, ui: { 'tier.cooldownNotice': 'Wait a moment' } },
      base,
    );

    expect(problems).toEqual([
      'Slide 1 needs a title.',
      `At most ${MAX_SLIDES} slides.`,
      '"tier.cooldownNotice" must keep {seconds}.',
    ]);
  });

  it('accepts a valid document and null', () => {
    expect(experienceProblems({ ui: { 'tier.cooldownNotice': 'Wait {seconds} s' } }, base)).toEqual([]);
    expect(experienceProblems(null, base)).toEqual([]);
  });
});

describe('uiFields', () => {
  it('lists every screen text with its section, base text and placeholders', () => {
    const fields = uiFields(base);
    const cooldown = fields.find((f) => f.key === 'tier.cooldownNotice')!;

    expect(fields.find((f) => f.key === 'login.welcomeTitle')).toMatchObject({
      section: 'login',
      base: base.ui.login.welcomeTitle,
      placeholders: [],
    });
    expect(cooldown.placeholders).toEqual(['{seconds}']);
    expect(fields.find((f) => f.key === 'dashboard.metrics.rank')?.section).toBe('dashboard');
    expect(fields.every((f) => typeof f.base === 'string')).toBe(true);
  });
});

describe('packs and files', () => {
  it('falls back to the first built-in pack for an unknown id', () => {
    expect(basePackFor('no-such-pack')).toBe(BUILT_IN_PACKS[0].pack);
    expect(basePackFor(undefined)).toBe(BUILT_IN_PACKS[0].pack);
  });

  it('accepts PNG, JPEG and WebP up to 2 MB', () => {
    const file = (type: string, size: number) => new File([new Uint8Array(size)], 'x', { type });

    expect(imageFileProblem(file('image/png', 10))).toBeNull();
    expect(imageFileProblem(file('image/webp', MAX_IMAGE_BYTES))).toBeNull();
    expect(imageFileProblem(file('image/svg+xml', 10))).toBe('Choose a PNG, JPEG or WebP image.');
    expect(imageFileProblem(file('image/jpeg', MAX_IMAGE_BYTES + 1))).toBe('Images must be at most 2 MB.');
  });
});

describe('debriefs in the editor helpers', () => {
  it('cleanExperience trims debriefs and drops blank ones', () => {
    expect(cleanExperience({ debriefs: { '1': ' Done. ', '2': '   ' } })).toEqual({ debriefs: { '1': 'Done.' } });
    expect(cleanExperience({ debriefs: { '1': '' } })).toBeNull();
  });

  it('experienceProblems flags tiers outside 1 to 50 and lines over 300 characters', () => {
    expect(experienceProblems({ debriefs: { '0': 'x', '51': 'y', '3': 'z'.repeat(301) } }, base)).toEqual([
      'Debrief tier 0 must be a number from 1 to 50.',
      'The tier 3 debrief is longer than 300 characters.',
      'Debrief tier 51 must be a number from 1 to 50.',
    ]);
    expect(isDebriefTier('50')).toBe(true);
    expect(isDebriefTier('07')).toBe(false);
  });
});
