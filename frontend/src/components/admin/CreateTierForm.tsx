"use client";

import { TierForm } from "@/src/components/admin/TierForm";
import type { CreateTierPayload } from "@/src/types/api";

/**
 * Create-tier form — a thin wrapper around the shared `TierForm` in create mode. Kept as its own
 * component so the event page's create section stays unchanged; all field logic lives in TierForm.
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
    <TierForm
      showOrderField
      submitLabel="Create tier"
      submittingLabel="Creating…"
      onSubmit={(payload) => onSubmit(payload as CreateTierPayload)}
      isSubmitting={isSubmitting}
      errorMessage={errorMessage}
    />
  );
}
