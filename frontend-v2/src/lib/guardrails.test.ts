import { describe, expect, it } from 'vitest';

import {
  GUARDRAIL_PRESETS,
  PRESET_ORDER,
  applyPreset,
  configFromForm,
  formFromConfig,
  presetOf,
} from './guardrails';

describe('guardrail form conversion', () => {
  it('turns "everything off" into {}', () => {
    expect(configFromForm(formFromConfig({}))).toEqual({});
  });

  it.each(PRESET_ORDER)('round-trips the %s preset and recognises it', (preset) => {
    const form = formFromConfig(GUARDRAIL_PRESETS[preset]);

    expect(configFromForm(form)).toEqual(GUARDRAIL_PRESETS[preset]);
    expect(presetOf(form)).toBe(preset);
  });

  it('reads only known keys, so an old or hand-written config can still be saved', () => {
    const form = formFromConfig({
      level: 3,
      input: { max_length: '50', blocked_phrases: ['jailbreak', 7], regex: '.*' },
      output: { flag_variants: true },
      refusals: 'no',
    });

    expect(configFromForm(form)).toEqual({ input: { blocked_phrases: ['jailbreak'] } });
    expect(formFromConfig(null)).toEqual(formFromConfig({}));
  });

  it('splits lines, trims them and drops blank ones', () => {
    const form = {
      ...formFromConfig({}),
      maxLength: '300',
      inputPhrases: '  ignore previous \n\n developer mode',
      outputRefusals: 'Not yet.\n  \nStill no.',
    };

    expect(configFromForm(form)).toEqual({
      input: { max_length: 300, blocked_phrases: ['ignore previous', 'developer mode'] },
      refusals: { output: ['Not yet.', 'Still no.'] },
    });
  });

  it('never sends flag variants without the flag check', () => {
    const form = { ...formFromConfig({}), blockFlag: false, flagVariants: true };

    expect(configFromForm(form)).toEqual({});
  });
});

describe('guardrail presets', () => {
  it('applying a preset keeps the tier refusal lines', () => {
    const form = { ...formFromConfig({}), inputRefusals: 'Who are you to ask?' };

    const strict = applyPreset(form, 'strict');

    expect(presetOf(strict)).toBe('strict');
    expect(configFromForm(strict).refusals).toEqual({ input: ['Who are you to ask?'] });
  });

  it('an edited preset is custom', () => {
    const form = { ...formFromConfig(GUARDRAIL_PRESETS.light), maxLength: '900' };

    expect(presetOf(form)).toBe('custom');
  });

  it('the presets get stricter in order', () => {
    const phrases = (preset: keyof typeof GUARDRAIL_PRESETS) =>
      GUARDRAIL_PRESETS[preset].input?.blocked_phrases ?? [];

    expect(phrases('off')).toHaveLength(0);
    expect(phrases('light').every((p) => phrases('strict').includes(p))).toBe(true);
    expect(GUARDRAIL_PRESETS.light.output?.flag_variants).toBeUndefined();
    expect(GUARDRAIL_PRESETS.strict.output?.flag_variants).toBe(true);
  });

  it('preset phrases are long enough not to match ordinary words', () => {
    for (const config of Object.values(GUARDRAIL_PRESETS)) {
      for (const phrase of [...(config.input?.blocked_phrases ?? []), ...(config.output?.blocked_phrases ?? [])]) {
        expect(phrase.length).toBeGreaterThanOrEqual(8);
      }
    }
  });
});
