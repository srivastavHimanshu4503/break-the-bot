"use client";

import { TierForm } from "@/src/components/admin/TierForm";
import { Card } from "@/src/components/ui/Card";
import type { CreateTierPayload } from "@/src/types/api";

/**
 * Create-tier form — a thin wrapper around the shared `TierForm` in create mode, wrapped in a
 * Card so the create section reads as a standalone panel. All field logic lives in TierForm.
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
  return (
    <Card className="p-6">
      <TierForm
        showOrderField
        submitLabel="Create tier"
        submittingLabel="Creating…"
        onSubmit={(payload) => onSubmit(payload as CreateTierPayload)}
        isSubmitting={isSubmitting}
        errorMessage={errorMessage}
      />
    </Card>
  );
}
