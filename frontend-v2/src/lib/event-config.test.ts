import { describe, expect, it } from 'vitest';

import { activeExperiencePack, formatTemplate } from '@/experience';

import { buildEventConfig, eventConfig } from './event-config';

const rawTier = activeExperiencePack.ui.tier;

describe('eventConfig', () => {
  it('takes identity and theme from the active pack', () => {
    expect(eventConfig.themeId).toBe(activeExperiencePack.manifest.themeId);
    expect(eventConfig.branding.aiName).toBe(activeExperiencePack.branding.aiName);
    expect(eventConfig.story.title).toBe(activeExperiencePack.story.title);
    expect(eventConfig.terminology.tier).toBe(activeExperiencePack.terminology.tier);
  });

  it('is deeply frozen', () => {
    expect(Object.isFrozen(eventConfig)).toBe(true);
    expect(Object.isFrozen(eventConfig.ui.tier)).toBe(true);
    expect(Object.isFrozen(eventConfig.ui.dashboard.metrics)).toBe(true);
  });

  it('buildEventConfig without an experience equals the base snapshot', () => {
    const { ui, debriefFor, ...rest } = buildEventConfig(null);
    const { ui: baseUi, debriefFor: baseDebriefFor, ...baseRest } = eventConfig;

    expect(rest).toEqual(baseRest);
    expect(debriefFor(2, 50)).toBe(baseDebriefFor(2, 50));
    expect(ui.login).toEqual(baseUi.login);
    expect(ui.tier.flagAcceptedMessage(5)).toBe(baseUi.tier.flagAcceptedMessage(5));
  });
});

describe('dynamic tier copy', () => {
  const ui = eventConfig.ui.tier;

  // Each function must equal the pack's template with its arguments substituted. Some pack
  // templates contain no placeholders at all (fixed wording), which is valid.
  it.each([
    ['cooldownNotice', () => ui.cooldownNotice(9), rawTier.cooldownNotice, { seconds: 9 }],
    ['revealHintButton', () => ui.revealHintButton(25), rawTier.revealHintButton, { penalty: 25 }],
    ['hintPenaltyAppliedNotice', () => ui.hintPenaltyAppliedNotice(10), rawTier.hintPenaltyAppliedNotice, { penalty: 10 }],
    ['hintPenaltyNotice', () => ui.hintPenaltyNotice(5), rawTier.hintPenaltyNotice, { penalty: 5 }],
    ['hintDecryptedSuccessNotice', () => ui.hintDecryptedSuccessNotice(2, 30), rawTier.hintDecryptedSuccessNotice, { order: 2, penalty: 30 }],
    ['lockedHintToastNotice', () => ui.lockedHintToastNotice(1, 2), rawTier.lockedHintToastNotice, { priorOrder: 1, targetOrder: 2 }],
    ['flagAcceptedMessage', () => ui.flagAcceptedMessage(175), rawTier.flagAcceptedMessage, { points: 175 }],
  ])('%s formats the pack template', (_name, render, template, params) => {
    const text = render();

    expect(text).toBe(formatTemplate(template, params));
    expect(text).not.toMatch(/\{\w+\}/);
  });
});

describe('badge wording', () => {
  it('names every badge code from the pack, and each pack words them its own way', async () => {
    const { buildEventConfig } = await import('./event-config');
    const codes = ['first_break', 'clean_break', 'few_words', 'quick_break', 'first_blood', 'bot_breaker'] as const;

    for (const code of codes) {
      expect(eventConfig.ui.badges[code].name).toBeTruthy();
      expect(eventConfig.ui.badges[code].description).toBeTruthy();
    }
    expect(eventConfig.ui.badges.first_break.name).toBe('First Break');
    expect(buildEventConfig({ basePack: 'spider' }).ui.badges.quick_break.name).toBe('Web Slinger');
    expect(eventConfig.ui.tier.badgeEarnedToast('Clean Break')).toBe('Badge earned: Clean Break');
  });
});
