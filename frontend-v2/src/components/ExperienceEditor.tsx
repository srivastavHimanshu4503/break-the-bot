/**
 * Admin editor for an event's experience pack (ADR-0014).
 *
 * Every field shows the base pack's text as its placeholder; leaving it blank keeps that
 * text. Images are uploaded as soon as they are chosen, and the event stores their ids.
 */

import { useId, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Trash2, TriangleAlert } from 'lucide-react';

import { api, assetUrl, type ExperienceDocument } from '@/lib/api';
import { glass } from '@/lib/glass';
import { THEME_REGISTRY } from '@/lib/theme';
import { packSlides } from '@/experience/assets';
import {
  BUILT_IN_PACKS,
  MAX_DEBRIEF_LENGTH,
  MAX_DEBRIEF_TIER,
  MAX_SLIDES,
  basePackFor,
  imageFileProblem,
  uiFields,
} from '@/experience/editing';
import { formatTemplate } from '@/experience';

type Section = 'story' | 'branding' | 'terminology';
type Slide = { title: string; image: string };

interface Props {
  value: ExperienceDocument;
  onChange: (value: ExperienceDocument) => void;
}

const STORY_FIELDS = [
  ['title', 'Title', 120],
  ['subtitle', 'Subtitle', 120],
  ['prologueTitle', 'Prologue heading', 80],
] as const;

const BRANDING_FIELDS = [
  ['organizationName', 'Organiser name'],
  ['companyName', 'Company name'],
  ['aiName', 'AI name'],
  ['targetAiSysLabel', 'AI label in the tier view'],
  ['supportName', 'Support name'],
  ['playerTitle', 'Player title'],
] as const;

const TERMINOLOGY_FIELDS = [
  ['tier', 'Tier'], ['tierPlural', 'Tiers'], ['hint', 'Hint'], ['hintPlural', 'Hints'],
  ['flag', 'Flag'], ['objective', 'Objective'], ['missionControl', 'Mission control'],
  ['dashboard', 'Dashboard'], ['leaderboard', 'Leaderboard'], ['profile', 'Profile'], ['chat', 'Chat'],
] as const;

function TextField({ label, value, placeholder, maxLength, onChange, multiline = false }: {
  label: string; value: string; placeholder: string; maxLength: number;
  onChange: (value: string) => void; multiline?: boolean;
}) {
  const id = useId();
  const common = {
    id, value, placeholder, maxLength,
    className: `w-full px-3 py-2 text-sm ${glass.input}`,
  };
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-white/60 mb-1">{label}</label>
      {multiline
        ? <textarea {...common} rows={2} onChange={(e) => onChange(e.target.value)} />
        : <input type="text" {...common} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

function Group({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="rounded-lg border border-white/10 bg-white/[0.02]">
      <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold text-white">{title}</summary>
      <div className="px-4 pb-4 pt-1 space-y-3">{children}</div>
    </details>
  );
}

function ImagePicker({ label, onUploaded }: { label: string; onUploaded: (id: string) => void }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const upload = async (file: File | undefined) => {
    if (!file) return;
    const problem = imageFileProblem(file);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    try {
      onUploaded((await api.uploadAsset(file)).id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <label
        htmlFor={id}
        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-theme/30 px-3 py-2 text-sm text-theme hover:bg-theme/10"
      >
        <ImagePlus size={16} /> {busy ? 'Uploading...' : label}
      </label>
      <input
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          void upload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && <p role="alert" className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}

export function ExperienceEditor({ value, onChange }: Props) {
  const base = basePackFor(value.basePack);
  const baseSlideCount = packSlides(base).length;
  const slides: Slide[] = value.prologueSlides ?? [];
  const themeSelectId = useId();
  const packSelectId = useId();

  const setSection = (section: Section, key: string, text: string) =>
    onChange({ ...value, [section]: { ...(value[section] ?? {}), [key]: text } });
  const setUi = (key: string, text: string) => onChange({ ...value, ui: { ...(value.ui ?? {}), [key]: text } });
  const setSlides = (next: Slide[]) => onChange({ ...value, prologueSlides: next });
  const moveSlide = (from: number, to: number) => {
    const next = [...slides];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setSlides(next);
  };

  const fieldsBySection = uiFields(base).reduce<Record<string, ReturnType<typeof uiFields>>>((groups, field) => {
    (groups[field.section] ??= []).push(field);
    return groups;
  }, {});

  return (
    <div className="space-y-3">
      <p className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
        <TriangleAlert size={16} className="shrink-0" />
        Everything here is public once the event is live, including images. Never put flags,
        system prompts or other secrets in the pack.
      </p>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={packSelectId} className="block text-xs font-medium text-white/60 mb-1">Base pack</label>
          <select
            id={packSelectId}
            value={value.basePack ?? BUILT_IN_PACKS[0].id}
            onChange={(e) => onChange({ ...value, basePack: e.target.value })}
            className={`w-full px-3 py-2 text-sm ${glass.input}`}
          >
            {BUILT_IN_PACKS.map((pack) => <option key={pack.id} value={pack.id}>{pack.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={themeSelectId} className="block text-xs font-medium text-white/60 mb-1">Accent colour</label>
          <select
            id={themeSelectId}
            value={value.themeId ?? ''}
            onChange={(e) => onChange({ ...value, themeId: e.target.value || undefined })}
            className={`w-full px-3 py-2 text-sm ${glass.input}`}
          >
            <option value="">Pack default ({THEME_REGISTRY[base.manifest.themeId]?.name ?? base.manifest.themeId})</option>
            {Object.values(THEME_REGISTRY).map((theme) => (
              <option key={theme.id} value={theme.id}>{theme.name}</option>
            ))}
          </select>
        </div>
      </div>

      <Group title="Story" open>
        {STORY_FIELDS.map(([key, label, max]) => (
          <TextField key={key} label={label} maxLength={max}
            value={value.story?.[key] ?? ''} placeholder={base.story[key]}
            onChange={(text) => setSection('story', key, text)} />
        ))}
        <p className="text-xs text-white/40">The briefing itself is the Mission Briefing field above.</p>
      </Group>

      <Group title={`Prologue slides (${slides.length || `default: ${baseSlideCount}`})`} open>
        {slides.length === 0 && (
          <p className="text-xs text-white/40">No slides uploaded: players see the base pack's {baseSlideCount} slides.</p>
        )}
        <ol className="space-y-2">
          {slides.map((slide, index) => (
            <li key={`${slide.image}-${index}`} className="flex items-center gap-3">
              <img src={assetUrl(slide.image)} alt={`Slide ${index + 1} preview`} className="h-14 w-20 shrink-0 rounded object-cover" />
              <div className="flex-1">
                <TextField label={`Slide ${index + 1} title`} maxLength={120} value={slide.title} placeholder="Required"
                  onChange={(title) => setSlides(slides.map((s, i) => (i === index ? { ...s, title } : s)))} />
              </div>
              <div className="flex gap-1">
                <button type="button" aria-label={`Move slide ${index + 1} up`} disabled={index === 0}
                  onClick={() => moveSlide(index, index - 1)} className="p-1 text-white/60 hover:text-white disabled:opacity-30"><ArrowUp size={16} /></button>
                <button type="button" aria-label={`Move slide ${index + 1} down`} disabled={index === slides.length - 1}
                  onClick={() => moveSlide(index, index + 1)} className="p-1 text-white/60 hover:text-white disabled:opacity-30"><ArrowDown size={16} /></button>
                <button type="button" aria-label={`Remove slide ${index + 1}`}
                  onClick={() => setSlides(slides.filter((_, i) => i !== index))} className="p-1 text-red-400/80 hover:text-red-300"><Trash2 size={16} /></button>
              </div>
            </li>
          ))}
        </ol>
        {slides.length < MAX_SLIDES && (
          <ImagePicker label="Add slide" onUploaded={(image) => setSlides([...slides, { title: '', image }])} />
        )}
      </Group>

      <Group title="Branding">
        {BRANDING_FIELDS.map(([key, label]) => (
          <TextField key={key} label={label} maxLength={80}
            value={value.branding?.[key] ?? ''} placeholder={base.branding[key]}
            onChange={(text) => setSection('branding', key, text)} />
        ))}
        <div className="flex items-center gap-3">
          {value.branding?.logo && (
            <>
              <img src={assetUrl(value.branding.logo)} alt="Logo preview" className="h-10 w-auto rounded bg-white/5 object-contain" />
              <button type="button" onClick={() => setSection('branding', 'logo', '')} className="text-xs text-red-400 hover:text-red-300">Remove logo</button>
            </>
          )}
          <ImagePicker label={value.branding?.logo ? 'Replace logo' : 'Upload logo'}
            onUploaded={(logo) => setSection('branding', 'logo', logo)} />
        </div>
      </Group>

      <DebriefsGroup value={value.debriefs ?? {}} fallback={base.ui.tier.debriefMessage}
        onChange={(debriefs) => onChange({ ...value, debriefs })} />

      <Group title="Wording">
        <div className="grid grid-cols-2 gap-3">
          {TERMINOLOGY_FIELDS.map(([key, label]) => (
            <TextField key={key} label={label} maxLength={80}
              value={value.terminology?.[key] ?? ''} placeholder={base.terminology[key]}
              onChange={(text) => setSection('terminology', key, text)} />
          ))}
        </div>
      </Group>

      <Group title="Advanced: all screen text">
        <p className="text-xs text-white/40">
          Keep placeholders such as {'{points}'} or {'{seconds}'}: the app fills them in.
        </p>
        {Object.entries(fieldsBySection).map(([section, fields]) => (
          <details key={section} className="rounded border border-white/5">
            <summary className="cursor-pointer px-3 py-2 text-xs font-semibold uppercase tracking-wider text-white/70">{section}</summary>
            <div className="space-y-2 px-3 pb-3">
              {fields.map((field) => (
                <TextField key={field.key} label={field.key} maxLength={500} multiline={field.base.length > 60}
                  value={value.ui?.[field.key] ?? ''} placeholder={field.base}
                  onChange={(text) => setUi(field.key, text)} />
              ))}
            </div>
          </details>
        ))}
      </Group>
    </div>
  );
}

/**
 * Per-tier debriefs: the line the tier's AI says when it is solved. Tiers without one use the
 * pack's general line (its placeholders are filled in for each tier).
 */
function DebriefsGroup({ value, fallback, onChange }: {
  value: Record<string, string>;
  fallback: string;
  onChange: (value: Record<string, string>) => void;
}) {
  const orders = Object.keys(value).map(Number).sort((a, b) => a - b);
  const nextOrder = Array.from({ length: MAX_DEBRIEF_TIER }, (_, i) => i + 1).find((n) => !(String(n) in value));
  const set = (order: number, line: string) => onChange({ ...value, [String(order)]: line });
  const remove = (order: number) => {
    const next = { ...value };
    delete next[String(order)];
    onChange(next);
  };

  return (
    <Group title={`Debriefs (${orders.length})`}>
      <p className="text-xs text-white/40">
        What the tier&apos;s AI says when the tier is solved. Tiers without their own line use:
        &quot;{formatTemplate(fallback, { order: 1, points: 100 })}&quot; (for tier 1, 100 points).
      </p>
      {orders.map((order) => (
        <div key={order} className="flex items-end gap-2">
          <div className="flex-1">
            <TextField label={`Tier ${order} debrief`} maxLength={MAX_DEBRIEF_LENGTH} multiline
              value={value[String(order)]} placeholder={formatTemplate(fallback, { order, points: 100 })}
              onChange={(line) => set(order, line)} />
          </div>
          <button type="button" aria-label={`Remove tier ${order} debrief`} onClick={() => remove(order)}
            className="mb-2 p-1 text-red-400/80 hover:text-red-300"><Trash2 size={16} /></button>
        </div>
      ))}
      {nextOrder && (
        <button type="button" onClick={() => set(nextOrder, '')}
          className="rounded-lg border border-theme/30 px-3 py-2 text-sm text-theme hover:bg-theme/10">
          Add debrief for tier {nextOrder}
        </button>
      )}
    </Group>
  );
}
