import { describe, expect, it } from 'vitest';

import type { ExperienceDocument } from '@/lib/api';
import { assetUrl } from '@/lib/api';
import { buildEventConfig } from '@/lib/event-config';
import { packSlides } from '@/experience/assets';

import { activeExperiencePack as base } from './loader';
import { applyExperience } from './merge';

const IMAGE = 'a'.repeat(64);
const LOGO = 'b'.repeat(64);

const jungle: ExperienceDocument = {
  basePack: 'spider',
  themeId: 'matrix-green',
  story: { title: 'Jungle Run', prologueTitle: 'Base Camp' },
  branding: { organizationName: 'Expedition Co', logo: LOGO },
  terminology: { tier: 'Trail', tierPlural: 'Trails' },
  ui: { 'login.welcomeTitle': 'Welcome, explorer', 'tier.flagAcceptedMessage': 'Trail cleared: +{points}' },
  prologueSlides: [{ title: 'The jungle wakes', image: IMAGE }],
};

describe('applyExperience', () => {
  it('returns the base pack unchanged without an experience', () => {
    expect(applyExperience(base, null)).toBe(base);
    expect(applyExperience(base, undefined)).toBe(base);
  });

  it('overrides story, branding, terminology, ui text and theme', () => {
    const pack = applyExperience(base, jungle);

    expect(pack.manifest.themeId).toBe('matrix-green');
    expect(pack.story.title).toBe('Jungle Run');
    expect(pack.story.prologueTitle).toBe('Base Camp');
    expect(pack.branding.organizationName).toBe('Expedition Co');
    expect(pack.terminology.tier).toBe('Trail');
    expect(pack.ui.login.welcomeTitle).toBe('Welcome, explorer');
  });

  it('keeps every field the experience does not set', () => {
    const pack = applyExperience(base, jungle);

    expect(pack.story.description).toBe(base.story.description);
    expect(pack.branding.aiName).toBe(base.branding.aiName);
    expect(pack.terminology.hint).toBe(base.terminology.hint);
    expect(pack.ui.login.submitButton).toBe(base.ui.login.submitButton);
  });

  it('ignores unknown theme ids, unknown keys, blank text and non-text targets', () => {
    const pack = applyExperience(base, {
      themeId: 'no-such-theme',
      story: { title: '   ' },
      ui: { 'login.noSuchKey': 'x', 'login': 'flattened', 'dashboard.metrics': 'not text', 'nowhere.at.all': 'x' },
      terminology: { constructor: 'x' } as ExperienceDocument['terminology'],
    });

    expect(pack.manifest.themeId).toBe(base.manifest.themeId);
    expect(pack.story.title).toBe(base.story.title);
    expect(pack.ui.login).toEqual(base.ui.login);
    expect(pack.ui.dashboard.metrics).toEqual(base.ui.dashboard.metrics);
    expect(Object.keys(pack.terminology)).toEqual(Object.keys(base.terminology));
  });

  it('never writes through inherited properties', () => {
    applyExperience(base, { ui: { 'constructor.name': 'x', 'login.toString': 'x', 'login.constructor': 'x' } });

    expect(({} as Record<string, unknown>).name).toBeUndefined();
    expect(Object.prototype.toString.call([])).toBe('[object Array]');
  });

  it('does not change the base pack', () => {
    applyExperience(base, jungle);

    expect(base.story.title).not.toBe('Jungle Run');
    expect(base.ui.login.welcomeTitle).not.toBe('Welcome, explorer');
  });
});

describe('buildEventConfig with an experience', () => {
  it('uses the uploaded prologue slides and logo', () => {
    const config = buildEventConfig(jungle);

    expect(config.prologueSlides).toEqual([{ title: 'The jungle wakes', image: assetUrl(IMAGE) }]);
    expect(config.logoUrl).toBe(assetUrl(LOGO));
  });

  it("falls back to the base pack's slides and no logo", () => {
    const config = buildEventConfig({ story: { title: 'Only a title' } });

    expect(config.prologueSlides).toEqual(packSlides(base));
    expect(config.logoUrl).toBeNull();
  });

  it('formats overridden templates', () => {
    expect(buildEventConfig(jungle).ui.tier.flagAcceptedMessage(150)).toBe('Trail cleared: +150');
  });
});

describe('buildEventConfig base pack choice', () => {
  it("uses the event's basePack, and the neutral default pack otherwise", async () => {
    const { basePackFor } = await import('./loader');

    expect(buildEventConfig(null).story.title).toBe('Break the Bot');
    expect(buildEventConfig({ basePack: 'spider' }).story.title).toBe(basePackFor('spider').story.title);
    expect(buildEventConfig({ basePack: 'spider' }).terminology.tier).toBe('Protocol');
    expect(buildEventConfig({ basePack: 'unknown-pack' }).terminology.tier).toBe('Level');
  });
});

describe('buildEventConfig debriefs', () => {
  it("uses the event's own debrief for a tier, else the pack's line with its placeholders filled", () => {
    const config = buildEventConfig({ debriefs: { '2': '  The Warden falls silent.  ' } });

    expect(config.debriefFor(2, 150)).toBe('The Warden falls silent.');
    expect(config.debriefFor(1, 75)).toBe('Level 1 cleared with 75 points. I did not see that coming.');
    expect(buildEventConfig(null).debriefFor(3, 0)).toBe(config.ui.tier.debriefMessage(3, 0));
  });

  it('a blank event debrief falls back to the pack line', () => {
    expect(buildEventConfig({ debriefs: { '1': '   ' } }).debriefFor(1, 10)).toContain('Level 1 cleared');
  });
});
