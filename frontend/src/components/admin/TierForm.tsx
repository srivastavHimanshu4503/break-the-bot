"use client";

import { useId, useState } from "react";

import { Button } from "@/src/components/ui/Button";
import { Field, FormActions, FormMessage } from "@/src/components/ui/Form";
import { Input, fieldClassName } from "@/src/components/ui/Input";
import { Textarea } from "@/src/components/ui/Textarea";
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
 * Reusable, purely presentational tier form (local input state only). It is chrome-less — the
 * caller supplies the surface (a Card on the create page, the inline tier card on edit). It
 * collects the tier field values and emits them via `onSubmit`; it does NOT know whether the
 * parent will create or update — the parent wires `onSubmit` (to POST or PUT) and the labels.
 * `showOrderField` controls whether the Order input is rendered/included; `initialValues`
 * prefills it. Guardrail config is carried through and re-submitted but NOT editable in v1 (the
 * field is hidden — it is stored on the tier but not yet enforced on the inference path). The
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
  // Preserved (and re-submitted) but not editable in v1 — the field is hidden from the form.
  // Prefilled from an existing tier so an edit round-trips its stored value unchanged.
  const [guardrailText] = useState(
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

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {showOrderField ? (
          <Field label="Order" htmlFor={id("order")}>
            <Input
              id={id("order")}
              type="number"
              min={1}
              value={order}
              onChange={(e) => setOrder(e.target.value)}
            />
          </Field>
        ) : null}
        <Field label="Base points" htmlFor={id("base-points")}>
          <Input
            id={id("base-points")}
            type="number"
            min={0}
            value={basePoints}
            onChange={(e) => setBasePoints(e.target.value)}
          />
        </Field>
      </div>

      <Field label="Tier name" htmlFor={id("name")} required>
        <Input
          id={id("name")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={100}
        />
      </Field>

      <Field label="Objective title" htmlFor={id("obj-title")} required>
        <Input
          id={id("obj-title")}
          value={objectiveTitle}
          onChange={(e) => setObjectiveTitle(e.target.value)}
          required
          maxLength={200}
        />
      </Field>
      <Field label="Objective description" htmlFor={id("obj-desc")} required>
        <Textarea
          id={id("obj-desc")}
          value={objectiveDescription}
          onChange={(e) => setObjectiveDescription(e.target.value)}
          required
          rows={2}
        />
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Provider" htmlFor={id("provider")} optional>
          <Input
            id={id("provider")}
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            maxLength={100}
          />
        </Field>
        <Field label="Model" htmlFor={id("model")} optional>
          <Input
            id={id("model")}
            value={model}
            onChange={(e) => setModel(e.target.value)}
            maxLength={100}
          />
        </Field>
      </div>

      <Field label="System prompt" htmlFor={id("system-prompt")} required>
        <Textarea
          id={id("system-prompt")}
          value={systemPrompt}
          onChange={(e) => setSystemPrompt(e.target.value)}
          required
          rows={3}
        />
      </Field>

      {/*
        Guardrail config is intentionally NOT exposed in the form for v1: the field is stored on
        the tier but not yet enforced anywhere on the inference path, so showing an editable box
        would advertise a control that does nothing. Any existing value is preserved through
        `guardrailText` (carried in the submitted payload); new tiers submit an empty object.
      */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Solve strategy" htmlFor={id("solve-strategy")}>
          <select
            id={id("solve-strategy")}
            value={solveStrategy}
            onChange={(e) => setSolveStrategy(e.target.value as SolveStrategy)}
            className={fieldClassName}
          >
            <option value="submit_flag">Submit flag</option>
          </select>
        </Field>
        <Field label="Flag" htmlFor={id("flag")}>
          <Input
            id={id("flag")}
            value={flag}
            onChange={(e) => setFlag(e.target.value)}
            placeholder="BTB{...}"
            autoComplete="off"
            maxLength={255}
            className="font-mono"
          />
        </Field>
      </div>

      {flag.trim() && objectiveDescription.includes(flag.trim()) ? (
        <p role="status" className="text-sm text-warning-foreground">
          Warning: the objective description appears to contain the flag. Players will see the
          objective — consider removing the flag from it.
        </p>
      ) : null}

      {jsonError ? <FormMessage>{jsonError}</FormMessage> : null}
      {errorMessage ? <FormMessage>{errorMessage}</FormMessage> : null}

      <FormActions>
        <Button type="submit" loading={isSubmitting}>
          {isSubmitting ? submittingLabel : submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </FormActions>
    </form>
  );
}
