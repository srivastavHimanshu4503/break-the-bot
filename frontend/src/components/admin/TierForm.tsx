"use client";

import { useId, useState } from "react";

import type { CreateTierPayload, SolveStrategy, UpdateTierPayload } from "@/src/types/api";

/** The editable representation used to prefill the form from an existing tier (an AdminTier). */
export type TierFormInitialValues = {
  name: string;
  objective_title: string;
  objective_description: string;
  system_prompt: string;
  guardrail_config: Record<string, unknown>;
  provider: string | null;
  model: string | null;
  base_points: number;
  solve_strategy: SolveStrategy;
  flag: string | null;
};

/**
 * Reusable, purely presentational tier form (local input state only). It collects the tier
 * field values and emits them via `onSubmit`; it does NOT know whether the parent will create
 * or update — the parent wires `onSubmit` (to POST or PUT) and the labels. `showOrderField`
 * (presentational) controls whether the Order input is rendered and included in the emitted
 * values; `initialValues` prefills it. Guardrail config is validated as a JSON object; the
 * parent surfaces backend errors via `errorMessage`. Labels are associated with their inputs.
 */
export function TierForm({
  initialValues,
  onSubmit,
  isSubmitting,
  errorMessage,
  onCancel,
  showOrderField = false,
  submitLabel,
  submittingLabel,
}: {
  initialValues?: TierFormInitialValues;
  onSubmit: (payload: CreateTierPayload | UpdateTierPayload) => void;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onCancel?: () => void;
  showOrderField?: boolean;
  submitLabel: string;
  submittingLabel: string;
}) {
  const iv = initialValues;
  const [order, setOrder] = useState("1"); // create-only
  const [name, setName] = useState(iv?.name ?? "");
  const [objectiveTitle, setObjectiveTitle] = useState(iv?.objective_title ?? "");
  const [objectiveDescription, setObjectiveDescription] = useState(iv?.objective_description ?? "");
  const [basePoints, setBasePoints] = useState(iv ? String(iv.base_points) : "0");
  const [provider, setProvider] = useState(iv?.provider ?? "");
  const [model, setModel] = useState(iv?.model ?? "");
  const [systemPrompt, setSystemPrompt] = useState(iv?.system_prompt ?? "");
  const [guardrailText, setGuardrailText] = useState(
    iv && Object.keys(iv.guardrail_config).length > 0
      ? JSON.stringify(iv.guardrail_config, null, 2)
      : "",
  );
  const [solveStrategy, setSolveStrategy] = useState<SolveStrategy>(iv?.solve_strategy ?? "submit_flag");
  const [flag, setFlag] = useState(iv?.flag ?? "");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const uid = useId();
  const id = (suffix: string) => `${uid}-${suffix}`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;

    let guardrail: Record<string, unknown> = {};
    if (guardrailText.trim()) {
      try {
        const parsed: unknown = JSON.parse(guardrailText);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          throw new Error("not an object");
        }
        guardrail = parsed as Record<string, unknown>;
      } catch {
        setJsonError("Guardrail config must be a valid JSON object.");
        return;
      }
    }
    setJsonError(null);

    const orderNum = Number(order);
    const basePointsNum = Number(basePoints);
    if (
      !name.trim() ||
      !objectiveTitle.trim() ||
      !objectiveDescription.trim() ||
      !systemPrompt.trim() ||
      Number.isNaN(basePointsNum) ||
      basePointsNum < 0
    ) {
      return;
    }
    if (showOrderField && (!Number.isInteger(orderNum) || orderNum < 1)) {
      return;
    }

    const fields = {
      name: name.trim(),
      system_prompt: systemPrompt,
      guardrail_config: guardrail,
      provider: provider.trim() || null,
      model: model.trim() || null,
      base_points: basePointsNum,
      objective_title: objectiveTitle.trim(),
      objective_description: objectiveDescription,
      solve_strategy: solveStrategy,
      flag: flag.trim() || null,
    };
    // Emit the collected values; include order only when its field is shown. The parent decides
    // what to do with them (create vs update) — this component does not.
    onSubmit(showOrderField ? { order: orderNum, ...fields } : fields);
  }

  const field = "w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500";
  const labelCls = "text-sm text-slate-300";

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {showOrderField ? (
          <div className="space-y-1">
            <label htmlFor={id("order")} className={labelCls}>Order</label>
            <input id={id("order")} type="number" min={1} value={order} onChange={(e) => setOrder(e.target.value)} className={field} />
          </div>
        ) : null}
        <div className="space-y-1">
          <label htmlFor={id("base-points")} className={labelCls}>Base points</label>
          <input id={id("base-points")} type="number" min={0} value={basePoints} onChange={(e) => setBasePoints(e.target.value)} className={field} />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor={id("name")} className={labelCls}>Tier name</label>
        <input id={id("name")} value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} className={field} />
      </div>

      <div className="space-y-1">
        <label htmlFor={id("obj-title")} className={labelCls}>Objective title</label>
        <input id={id("obj-title")} value={objectiveTitle} onChange={(e) => setObjectiveTitle(e.target.value)} required maxLength={200} className={field} />
      </div>
      <div className="space-y-1">
        <label htmlFor={id("obj-desc")} className={labelCls}>Objective description</label>
        <textarea id={id("obj-desc")} value={objectiveDescription} onChange={(e) => setObjectiveDescription(e.target.value)} required rows={2} className={field} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={id("provider")} className={labelCls}>Provider <span className="text-slate-500">(optional)</span></label>
          <input id={id("provider")} value={provider} onChange={(e) => setProvider(e.target.value)} maxLength={100} className={field} />
        </div>
        <div className="space-y-1">
          <label htmlFor={id("model")} className={labelCls}>Model <span className="text-slate-500">(optional)</span></label>
          <input id={id("model")} value={model} onChange={(e) => setModel(e.target.value)} maxLength={100} className={field} />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor={id("system-prompt")} className={labelCls}>System prompt</label>
        <textarea id={id("system-prompt")} value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} required rows={3} className={field} />
      </div>

      <div className="space-y-1">
        <label htmlFor={id("guardrail")} className={labelCls}>Guardrail config <span className="text-slate-500">(optional JSON object)</span></label>
        <textarea id={id("guardrail")} value={guardrailText} onChange={(e) => setGuardrailText(e.target.value)} rows={2} placeholder="{}" className={`${field} font-mono`} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={id("solve-strategy")} className={labelCls}>Solve strategy</label>
          <select id={id("solve-strategy")} value={solveStrategy} onChange={(e) => setSolveStrategy(e.target.value as SolveStrategy)} className={field}>
            <option value="submit_flag">Submit flag</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor={id("flag")} className={labelCls}>Flag</label>
          <input id={id("flag")} value={flag} onChange={(e) => setFlag(e.target.value)} placeholder="BTB{...}" autoComplete="off" maxLength={255} className={`${field} font-mono`} />
        </div>
      </div>

      {flag.trim() && objectiveDescription.includes(flag.trim()) ? (
        <p role="status" className="text-sm text-amber-400">
          Warning: the objective description appears to contain the flag. Players will see the
          objective — consider removing the flag from it.
        </p>
      ) : null}

      {jsonError ? <p role="alert" className="text-sm text-red-400">{jsonError}</p> : null}
      {errorMessage ? <p role="alert" className="text-sm text-red-400">{errorMessage}</p> : null}

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-60"
        >
          {isSubmitting ? submittingLabel : submitLabel}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
          >
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
