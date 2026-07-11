"use client";

import { useEffect, useState } from "react";

import { AddHintForm } from "@/src/components/admin/AddHintForm";
import { TierForm } from "@/src/components/admin/TierForm";
import { Badge } from "@/src/components/Badge";
import type { AdminTierSummary, UpdateTierPayload } from "@/src/types/api";

/**
 * Authored tiers with an inline add-hint form and an inline edit form per tier (presentational;
 * owns only the local "which tier's form is open" UI state). The page owns the add-hint and
 * update mutations; `addingTierId`/`updatingTierId` disable the in-flight tier, `hintResetTick`
 * remounts the hint form to clear it, and `editResetTick` (bumped on a successful update)
 * collapses the open edit form.
 */
export function AdminTierList({
  tiers,
  onAddHint,
  addingTierId,
  hintResetTick,
  onUpdateTier,
  updatingTierId,
  updateErrorMessage,
  editResetTick,
}: {
  tiers: AdminTierSummary[];
  onAddHint: (tierId: string, text: string, penaltyPoints: number) => void;
  addingTierId: string | null;
  hintResetTick: number;
  onUpdateTier: (tierId: string, payload: UpdateTierPayload) => void;
  updatingTierId: string | null;
  updateErrorMessage?: string | null;
  editResetTick: number;
}) {
  const [openTierId, setOpenTierId] = useState<string | null>(null);
  const [openEditTierId, setOpenEditTierId] = useState<string | null>(null);

  // Collapse the edit form after a successful update (page bumps editResetTick).
  useEffect(() => {
    setOpenEditTierId(null);
  }, [editResetTick]);

  return (
    <div className="space-y-3">
      {tiers.map(({ tier, hints }) => (
        <div key={tier.id} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-wide text-slate-500">
                Tier {tier.order}
              </span>
              <h3 className="text-base font-semibold">{tier.name}</h3>
              <p className="text-sm text-slate-400">{tier.objective.title}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Badge>{tier.base_points} pts</Badge>
              <Badge variant="muted">
                {hints.length} hint{hints.length === 1 ? "" : "s"}
              </Badge>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOpenTierId(openTierId === tier.id ? null : tier.id)}
              className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
            >
              {openTierId === tier.id ? "Cancel" : "Add hint"}
            </button>
            <button
              type="button"
              onClick={() => setOpenEditTierId(openEditTierId === tier.id ? null : tier.id)}
              className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
            >
              {openEditTierId === tier.id ? "Close" : "Edit"}
            </button>
          </div>

          {openTierId === tier.id ? (
            <div className="mt-3">
              <AddHintForm
                key={`${tier.id}-${hintResetTick}`}
                onSubmit={(text, penalty) => onAddHint(tier.id, text, penalty)}
                isSubmitting={addingTierId === tier.id}
              />
            </div>
          ) : null}

          {openEditTierId === tier.id ? (
            <div className="mt-3">
              <TierForm
                key={`${tier.id}-edit-${editResetTick}`}
                submitLabel="Save changes"
                submittingLabel="Saving…"
                initialValues={{
                  name: tier.name,
                  objective_title: tier.objective.title,
                  objective_description: tier.objective.description,
                  system_prompt: tier.system_prompt,
                  guardrail_config: tier.guardrail_config,
                  provider: tier.provider,
                  model: tier.model,
                  base_points: tier.base_points,
                  solve_strategy: tier.solve_strategy,
                  flag: tier.flag,
                }}
                onSubmit={(payload) => onUpdateTier(tier.id, payload as UpdateTierPayload)}
                isSubmitting={updatingTierId === tier.id}
                errorMessage={updatingTierId === tier.id ? null : updateErrorMessage}
                onCancel={() => setOpenEditTierId(null)}
              />
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
