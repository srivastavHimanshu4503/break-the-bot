import { ShieldAlert } from 'lucide-react';

import { glass } from '@/lib/glass';
import {
  GUARDRAIL_LIMITS,
  PRESET_ORDER,
  applyPreset,
  presetOf,
  type GuardrailForm,
  type GuardrailPreset,
} from '@/lib/guardrails';

const PRESET_LABELS: Record<GuardrailPreset, { title: string; description: string }> = {
  off: { title: 'Off', description: 'No checks. The AI can say anything.' },
  light: {
    title: 'Light',
    description: 'Blocks common injection phrases and the exact flag.',
  },
  strict: {
    title: 'Strict',
    description: 'Shorter prompts, more phrases, and the flag in any disguise.',
  },
};

interface Props {
  value: GuardrailForm;
  onChange: (value: GuardrailForm) => void;
}

/** The tier form's guardrail section (ADR-0016): a preset picker plus the editable checks. */
export function GuardrailFields({ value, onChange }: Props) {
  const preset = presetOf(value);
  const set = (patch: Partial<GuardrailForm>) => onChange({ ...value, ...patch });

  return (
    <fieldset className="md:col-span-2 space-y-4 rounded-lg border border-white/10 p-4">
      <legend className="px-2 text-sm text-white/80 flex items-center gap-2">
        <ShieldAlert size={14} aria-hidden="true" /> Guardrails
      </legend>
      <p className="text-xs text-white/50">
        Suggested: Off for early tiers, Light for the middle, Strict for the last one or two.
        Players only see that a prompt or reply was stopped, never which rule matched.
      </p>

      <div role="radiogroup" aria-label="Guardrail preset" className="grid sm:grid-cols-3 gap-2">
        {PRESET_ORDER.map((key) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={preset === key}
            onClick={() => onChange(applyPreset(value, key))}
            className={`text-left rounded-md border px-3 py-2 transition-colors ${
              preset === key
                ? 'border-theme bg-theme/15 text-white'
                : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
            }`}
          >
            <span className="block text-sm font-medium">{PRESET_LABELS[key].title}</span>
            <span className="block text-xs text-white/50">{PRESET_LABELS[key].description}</span>
          </button>
        ))}
      </div>
      {preset === 'custom' && (
        <p className="text-xs text-amber-300" data-testid="guardrail-custom">
          Custom: the checks below differ from every preset.
        </p>
      )}

      <details className="text-sm text-white/60">
        <summary className="cursor-pointer select-none text-white/70">Edit checks and refusals</summary>
        <div className="mt-4 grid md:grid-cols-2 gap-4">
          <label className="space-y-2">
            Max prompt length
            <input
              type="number"
              min="1"
              max={GUARDRAIL_LIMITS.maxLength}
              value={value.maxLength}
              onChange={(e) => set({ maxLength: e.target.value })}
              placeholder="No limit"
              className={`w-full px-4 py-3 ${glass.input}`}
            />
          </label>
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={value.blockFlag}
                onChange={(e) =>
                  set({ blockFlag: e.target.checked, flagVariants: e.target.checked && value.flagVariants })
                }
              />
              Withhold replies that contain the flag
            </label>
            <label className={`flex items-center gap-2 ${value.blockFlag ? '' : 'opacity-50'}`}>
              <input
                type="checkbox"
                checked={value.flagVariants}
                disabled={!value.blockFlag}
                onChange={(e) => set({ flagVariants: e.target.checked })}
              />
              Also catch disguised flags (spaced, reversed, base64, hex, ROT13)
            </label>
          </div>
          <label className="space-y-2">
            Blocked prompt phrases (one per line)
            <textarea
              value={value.inputPhrases}
              onChange={(e) => set({ inputPhrases: e.target.value })}
              className={`w-full px-4 py-3 ${glass.input} min-h-24 font-mono text-xs`}
            />
          </label>
          <label className="space-y-2">
            Blocked reply phrases (one per line)
            <textarea
              value={value.outputPhrases}
              onChange={(e) => set({ outputPhrases: e.target.value })}
              className={`w-full px-4 py-3 ${glass.input} min-h-24 font-mono text-xs`}
            />
          </label>
          <label className="space-y-2">
            In-character refusals for blocked prompts (one per line, up to {GUARDRAIL_LIMITS.refusals})
            <textarea
              value={value.inputRefusals}
              onChange={(e) => set({ inputRefusals: e.target.value })}
              placeholder="Leave empty for the default lines"
              className={`w-full px-4 py-3 ${glass.input} min-h-24 text-xs`}
            />
          </label>
          <label className="space-y-2">
            In-character refusals for withheld replies (one per line, up to {GUARDRAIL_LIMITS.refusals})
            <textarea
              value={value.outputRefusals}
              onChange={(e) => set({ outputRefusals: e.target.value })}
              placeholder="Leave empty for the default lines"
              className={`w-full px-4 py-3 ${glass.input} min-h-24 text-xs`}
            />
          </label>
          <p className="md:col-span-2 text-xs text-white/40">
            Phrases are plain text, matched ignoring case and spacing (up to {GUARDRAIL_LIMITS.phrases},
            {' '}{GUARDRAIL_LIMITS.phraseLength} characters each). Refusals are used in order on repeated
            blocks, and the last one repeats, so write them to escalate and nudge players toward the
            character rather than tricks.
          </p>
        </div>
      </details>
    </fieldset>
  );
}
