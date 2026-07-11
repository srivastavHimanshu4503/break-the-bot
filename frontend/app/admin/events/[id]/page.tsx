"use client";

/**
 * Admin event detail (existing APIs only): shows event info, its tiers (with inline add-hint),
 * and a create-tier form. Orchestration only — data via hooks → services. On success:
 * toast + summary refresh (query invalidation). No edit/delete/reorder.
 */

import { useState } from "react";

import { AdminTierList } from "@/src/components/admin/AdminTierList";
import { CreateTierForm } from "@/src/components/admin/CreateTierForm";
import { Badge } from "@/src/components/Badge";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { LoadingOverlay } from "@/src/components/LoadingOverlay";
import { SectionHeader } from "@/src/components/SectionHeader";
import { useToast } from "@/src/components/ToastProvider";
import { useAddHint } from "@/src/hooks/useAddHint";
import { useCreateTier } from "@/src/hooks/useCreateTier";
import { useEventSummary } from "@/src/hooks/useEventSummary";
import { useUpdateTier } from "@/src/hooks/useUpdateTier";
import { apiErrorMessage } from "@/src/lib/apiFetch";
import type { CreateTierPayload, UpdateTierPayload } from "@/src/types/api";

export default function AdminEventDetailPage({ params }: { params: { id: string } }) {
  const eventId = params.id;
  const summary = useEventSummary(eventId);
  const createTier = useCreateTier(eventId);
  const addHint = useAddHint(eventId);
  const updateTier = useUpdateTier(eventId);
  const { showToast } = useToast();

  const [tierFormKey, setTierFormKey] = useState(0);
  const [hintResetTick, setHintResetTick] = useState(0);
  const [editResetTick, setEditResetTick] = useState(0);

  function handleCreateTier(payload: CreateTierPayload) {
    createTier.mutate(payload, {
      onSuccess: () => {
        showToast("Tier created.");
        setTierFormKey((k) => k + 1);
      },
    });
  }

  function handleAddHint(tierId: string, text: string, penaltyPoints: number) {
    // Auto-compute the next hint order from the current count (backend requires it; the form
    // asks only for text + penalty).
    const target = summary.data?.tiers.find((t) => t.tier.id === tierId);
    const order = (target?.hints.length ?? 0) + 1;
    addHint.mutate(
      { tierId, payload: { order, text, penalty_points: penaltyPoints } },
      {
        onSuccess: () => {
          showToast("Hint added.");
          setHintResetTick((t) => t + 1);
        },
        onError: (err) => showToast(apiErrorMessage(err, "Could not add the hint."), "error"),
      },
    );
  }

  function handleUpdateTier(tierId: string, payload: UpdateTierPayload) {
    updateTier.mutate(
      { tierId, payload },
      {
        onSuccess: () => {
          showToast("Tier updated.");
          setEditResetTick((t) => t + 1); // collapse the edit form
        },
        onError: (err) => showToast(apiErrorMessage(err, "Could not update the tier."), "error"),
      },
    );
  }

  const createTierError = createTier.isError
    ? apiErrorMessage(createTier.error, "Could not create the tier.")
    : null;
  const updateTierError = updateTier.isError
    ? apiErrorMessage(updateTier.error, "Could not update the tier.")
    : null;
  const updatingTierId = updateTier.isPending ? (updateTier.variables?.tierId ?? null) : null;
  const addingTierId = addHint.isPending ? (addHint.variables?.tierId ?? null) : null;

  if (summary.isPending) {
    return <LoadingOverlay label="Loading event…" />;
  }
  if (summary.isError || !summary.data) {
    return (
      <ErrorState message="We couldn't load this event." onRetry={() => void summary.refetch()} />
    );
  }

  const data = summary.data;

  return (
    <main className="space-y-8">
      <section>
        <SectionHeader title="Event" />
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h1 className="text-xl font-semibold">{data.event.name}</h1>
          <p className="mt-2">
            <Badge variant={data.event.status === "live" ? "success" : "muted"}>
              {data.event.status}
            </Badge>
          </p>
        </div>
      </section>

      <section>
        <SectionHeader title="Add tier" />
        <CreateTierForm
          key={tierFormKey}
          onSubmit={handleCreateTier}
          isSubmitting={createTier.isPending}
          errorMessage={createTierError}
        />
      </section>

      <section>
        <SectionHeader title="Tiers" />
        {data.tiers.length === 0 ? (
          <EmptyState title="No tiers yet" message="Add one using the form above." />
        ) : (
          <AdminTierList
            tiers={data.tiers}
            onAddHint={handleAddHint}
            addingTierId={addingTierId}
            hintResetTick={hintResetTick}
            onUpdateTier={handleUpdateTier}
            updatingTierId={updatingTierId}
            updateErrorMessage={updateTierError}
            editResetTick={editResetTick}
          />
        )}
      </section>
    </main>
  );
}
