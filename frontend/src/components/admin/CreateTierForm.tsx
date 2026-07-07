"use client";

import { useId, useState } from "react";

import type { CreateTierPayload, SolveStrategy } from "@/src/types/api";

/**
 * Create-tier form (presentational + local input state). Assembles a CreateTierPayload and
 * validates the guardrail config as a JSON object before submitting; the page runs the mutation
 * and surfaces backend errors via `errorMessage`. All labels are associated with their inputs.
 */
export function CreateTierForm({
  onSubmit,
  isSubmitting,
  errorMessage,
}: {
  onSubmit: (payload: CreateTierPayload) => void;
  isSubmitting: boolean;
  errorMessage?: string | null;
}) {
  const [order, setOrder] = useState("1");
  const [name, setName] = useState("");
  const [objectiveTitle, setObjectiveTitle] = useState("");
  const [objectiveDescription, setObjectiveDescription] = useState("");
  const [basePoints, setBasePoints] = useState("0");
  const [provider, setProvider] = useState("");
  const [model, setModel] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [guardrailText, setGuardrailText] = useState("");
  const [solveStrategy, setSolveStrategy] = useState<SolveStrategy>("submit_flag");
  const [flag, setFlag] = useState("");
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
      !Number.isInteger(orderNum) ||
      orderNum < 1 ||
      Number.isNaN(basePointsNum) ||
      basePointsNum < 0
    ) {
      return;
    }

    onSubmit({
      order: orderNum,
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
    });
  }

  const field = "w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500";
  const labelCls = "text-sm text-slate-300";

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={id("order")} className={labelCls}>Order</label>
          <input id={id("order")} type="number" min={1} value={order} onChange={(e) => setOrder(e.target.value)} className={field} />
        </div>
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

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-60"
      >
        {isSubmitting ? "Creating…" : "Create tier"}
      </button>
    </form>
  );
}
