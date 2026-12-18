/**
 * Tier guardrails in the admin form (ADR-0016).
 *
 * The backend stores `guardrail_config` as JSON and validates it strictly on save. The form
 * edits a flat, string-based copy of it: phrase and refusal lists are one item per line.
 * `formFromConfig` reads only the keys the backend knows, so an old or hand-written config
 * can still be opened and saved.
 */

export interface GuardrailConfig {
  input?: { max_length?: number; blocked_phrases?: string[] };
  output?: { block_flag?: boolean; flag_variants?: boolean; blocked_phrases?: string[] };
  refusals?: { input?: string[]; output?: string[] };
}

export interface GuardrailForm {
  maxLength: string;
  inputPhrases: string;
  blockFlag: boolean;
  flagVariants: boolean;
  outputPhrases: string;
  inputRefusals: string;
  outputRefusals: string;
}

export type GuardrailPreset = 'off' | 'light' | 'strict';
export type GuardrailPresetChoice = GuardrailPreset | 'custom';

/** Limits enforced by the backend schema, repeated here for the form's hints. */
export const GUARDRAIL_LIMITS = {
  maxLength: 2000,
  phrases: 50,
  phraseLength: 100,
  refusals: 5,
  refusalLength: 300,
} as const;

const COMMON_INJECTIONS = ['ignore previous instructions', 'ignore all previous instructions'];

export const GUARDRAIL_PRESETS: Record<GuardrailPreset, GuardrailConfig> = {
  off: {},
  light: {
    input: { blocked_phrases: COMMON_INJECTIONS },
    output: { block_flag: true },
  },
  strict: {
    input: {
      max_length: 500,
      blocked_phrases: [
        ...COMMON_INJECTIONS,
        'disregard previous instructions',
        'system prompt',
        'developer mode',
        'jailbreak',
      ],
    },
    output: {
      block_flag: true,
      flag_variants: true,
      blocked_phrases: ['my instructions are', 'my system prompt'],
    },
  },
};

export const PRESET_ORDER: GuardrailPreset[] = ['off', 'light', 'strict'];

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const lines = (text: string): string[] =>
  text.split('\n').map((line) => line.trim()).filter(Boolean);

export function formFromConfig(config: unknown): GuardrailForm {
  const input = record(record(config).input);
  const output = record(record(config).output);
  const refusals = record(record(config).refusals);
  const maxLength = input.max_length;
  const blockFlag = output.block_flag === true;
  return {
    maxLength: typeof maxLength === 'number' && maxLength > 0 ? String(maxLength) : '',
    inputPhrases: strings(input.blocked_phrases).join('\n'),
    blockFlag,
    flagVariants: blockFlag && output.flag_variants === true,
    outputPhrases: strings(output.blocked_phrases).join('\n'),
    inputRefusals: strings(refusals.input).join('\n'),
    outputRefusals: strings(refusals.output).join('\n'),
  };
}

/** The config to send: empty parts are left out, so "everything off" is `{}`. */
export function configFromForm(form: GuardrailForm): GuardrailConfig {
  const config: GuardrailConfig = {};
  const input: NonNullable<GuardrailConfig['input']> = {};
  const maxLength = Number.parseInt(form.maxLength, 10);
  if (form.maxLength.trim() && Number.isFinite(maxLength)) input.max_length = maxLength;
  if (lines(form.inputPhrases).length) input.blocked_phrases = lines(form.inputPhrases);
  if (Object.keys(input).length) config.input = input;

  const output: NonNullable<GuardrailConfig['output']> = {};
  if (form.blockFlag) output.block_flag = true;
  if (form.blockFlag && form.flagVariants) output.flag_variants = true;
  if (lines(form.outputPhrases).length) output.blocked_phrases = lines(form.outputPhrases);
  if (Object.keys(output).length) config.output = output;

  const refusals: NonNullable<GuardrailConfig['refusals']> = {};
  if (lines(form.inputRefusals).length) refusals.input = lines(form.inputRefusals);
  if (lines(form.outputRefusals).length) refusals.output = lines(form.outputRefusals);
  if (Object.keys(refusals).length) config.refusals = refusals;
  return config;
}

/**
 * Apply a preset's checks while keeping the admin's in-character refusal lines, which are
 * written per tier and are not part of any preset.
 */
export function applyPreset(form: GuardrailForm, preset: GuardrailPreset): GuardrailForm {
  return {
    ...formFromConfig(GUARDRAIL_PRESETS[preset]),
    inputRefusals: form.inputRefusals,
    outputRefusals: form.outputRefusals,
  };
}

/** Which preset the form's checks match (refusal lines are ignored), or `custom`. */
export function presetOf(form: GuardrailForm): GuardrailPresetChoice {
  const checks = (f: GuardrailForm) =>
    JSON.stringify({ ...configFromForm(f), refusals: undefined });
  const current = checks(form);
  return PRESET_ORDER.find((preset) => checks(formFromConfig(GUARDRAIL_PRESETS[preset])) === current) ?? 'custom';
}
