"use client";

import { useEffect, useState } from "react";

import { AddHintForm } from "@/src/components/admin/AddHintForm";
import { TierForm } from "@/src/components/admin/TierForm";
import { ActionBar } from "@/src/components/ui/ActionBar";
import { Badge } from "@/src/components/ui/Badge";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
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
        <Card key={tier.id} className="p-4">
          <ActionBar
            title={`Tier ${tier.order} · ${tier.name}`}
            description={tier.objective.title}
            actions={
              <>
                <Badge variant="neutral">{tier.base_points} pts</Badge>
                <Badge variant="muted">
                  {hints.length} hint{hints.length === 1 ? "" : "s"}
                </Badge>
              </>
            }
          />

          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpenTierId(openTierId === tier.id ? null : tier.id)}
            >
              {openTierId === tier.id ? "Cancel" : "Add hint"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpenEditTierId(openEditTierId === tier.id ? null : tier.id)}
            >
              {openEditTierId === tier.id ? "Close" : "Edit"}
            </Button>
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
            <div className="mt-3 rounded-lg border border-border bg-surface-2 p-4">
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
        </Card>
      ))}
    </div>
  );
}
