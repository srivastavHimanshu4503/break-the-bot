"use client";

import { useState } from "react";

import type { CreateTierPayload } from "@/src/types/api";

/**
 * Create-tier form (presentational + local input state). Assembles a CreateTierPayload and
 * validates the guardrail config as a JSON object before submitting; the page runs the mutation
 * and surfaces backend errors via `errorMessage`.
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
  const [jsonError, setJsonError] = useState<string | null>(null);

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
    });
  }

  const field = "w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500";

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-sm text-slate-300">Order</label>
          <input type="number" min={1} value={order} onChange={(e) => setOrder(e.target.value)} className={field} />
        </div>
        <div className="space-y-1">
          <label className="text-sm text-slate-300">Base points</label>
          <input type="number" min={0} value={basePoints} onChange={(e) => setBasePoints(e.target.value)} className={field} />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-sm text-slate-300">Tier name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} className={field} />
      </div>

      <div className="space-y-1">
        <label className="text-sm text-slate-300">Objective title</label>
        <input value={objectiveTitle} onChange={(e) => setObjectiveTitle(e.target.value)} required maxLength={200} className={field} />
      </div>
      <div className="space-y-1">
        <label className="text-sm text-slate-300">Objective description</label>
        <textarea value={objectiveDescription} onChange={(e) => setObjectiveDescription(e.target.value)} required rows={2} className={field} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-sm text-slate-300">Provider <span className="text-slate-500">(optional)</span></label>
          <input value={provider} onChange={(e) => setProvider(e.target.value)} maxLength={100} className={field} />
        </div>
        <div className="space-y-1">
          <label className="text-sm text-slate-300">Model <span className="text-slate-500">(optional)</span></label>
          <input value={model} onChange={(e) => setModel(e.target.value)} maxLength={100} className={field} />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-sm text-slate-300">System prompt</label>
        <textarea value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} required rows={3} className={field} />
      </div>

      <div className="space-y-1">
        <label className="text-sm text-slate-300">Guardrail config <span className="text-slate-500">(optional JSON object)</span></label>
        <textarea
          value={guardrailText}
          onChange={(e) => setGuardrailText(e.target.value)}
          rows={2}
          placeholder='{}'
          className={`${field} font-mono`}
        />
      </div>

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
