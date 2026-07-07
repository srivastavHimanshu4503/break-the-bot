"use client";

import { useState } from "react";

import { AddHintForm } from "@/src/components/admin/AddHintForm";
import { Badge } from "@/src/components/Badge";
import type { AdminTierSummary } from "@/src/types/api";

/**
 * Authored tiers with an inline add-hint form per tier (presentational; owns only the local
 * "which tier's form is open" UI state). No edit/delete/reorder — those have no backend. The
 * page owns the add-hint mutation; `addingTierId` disables the in-flight tier, and
 * `hintResetTick` (bumped on success) remounts the form to clear it.
 */
export function AdminTierList({
  tiers,
  onAddHint,
  addingTierId,
  hintResetTick,
}: {
  tiers: AdminTierSummary[];
  onAddHint: (tierId: string, text: string, penaltyPoints: number) => void;
  addingTierId: string | null;
  hintResetTick: number;
}) {
  const [openTierId, setOpenTierId] = useState<string | null>(null);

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

          <button
            type="button"
            onClick={() => setOpenTierId(openTierId === tier.id ? null : tier.id)}
            className="mt-3 rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            {openTierId === tier.id ? "Cancel" : "Add hint"}
          </button>

          {openTierId === tier.id ? (
            <div className="mt-3">
              <AddHintForm
                key={`${tier.id}-${hintResetTick}`}
                onSubmit={(text, penalty) => onAddHint(tier.id, text, penalty)}
                isSubmitting={addingTierId === tier.id}
              />
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
