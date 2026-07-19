"use client";

/**
 * Admin event detail (existing APIs only): shows event info, its tiers (with inline add-hint),
 * and a create-tier form. Orchestration only — data via hooks → services. On success:
 * toast + summary refresh (query invalidation). No edit/delete/reorder.
 */

import { useState } from "react";

import { AdminTierList } from "@/src/components/admin/AdminTierList";
import { CreateTierForm } from "@/src/components/admin/CreateTierForm";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { PageHeader } from "@/src/components/layout";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { ActionBar } from "@/src/components/ui/ActionBar";
import { Button } from "@/src/components/ui/Button";
import { StatCard } from "@/src/components/ui/StatCard";
import { StatGrid } from "@/src/components/ui/StatGrid";
import { StatusBadge } from "@/src/components/ui/StatusBadge";
import { useToast } from "@/src/components/ToastProvider";
import { useAddHint } from "@/src/hooks/useAddHint";
import { useCreateTier } from "@/src/hooks/useCreateTier";
import { useEventSummary } from "@/src/hooks/useEventSummary";
import { useUpdateTier } from "@/src/hooks/useUpdateTier";
import { apiErrorMessage } from "@/src/lib/apiFetch";
import type { CreateTierPayload, UpdateTierPayload } from "@/src/types/api";

/** Format an optional ISO timestamp for display; "—" when absent. */
function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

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
  const [showAddTier, setShowAddTier] = useState(false);

  function handleCreateTier(payload: CreateTierPayload) {
    createTier.mutate(payload, {
      onSuccess: () => {
        showToast("Tier created.");
        setTierFormKey((k) => k + 1);
        setShowAddTier(false); // collapse the add-tier panel after a successful create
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
    return <LoadingSkeleton />;
  }
  if (summary.isError || !summary.data) {
    return (
      <ErrorState message="We couldn't load this event." onRetry={() => void summary.refetch()} />
    );
  }

  const data = summary.data;

  const tierCount = data.tiers.length;
  const hintCount = data.tiers.reduce((sum, t) => sum + t.hints.length, 0);
  const totalPoints = data.tiers.reduce((sum, t) => sum + t.tier.base_points, 0);

  return (
    <>
      <PageHeader
        eyebrow="Event"
        title={data.event.name}
        description={`Starts ${formatWhen(data.event.starts_at)} · Ends ${formatWhen(data.event.ends_at)}`}
        actions={<StatusBadge status={data.event.status} />}
      />

      <div className="space-y-8">
        <StatGrid columns={3}>
          <StatCard title="Tiers" value={tierCount} description="Authored for this event" />
          <StatCard title="Hints" value={hintCount} description="Across all tiers" />
          <StatCard title="Base points" value={totalPoints} description="Total available" />
        </StatGrid>

        <div className="space-y-4">
          <ActionBar
            title="Tiers"
            description={`${tierCount} tier${tierCount === 1 ? "" : "s"}`}
            actions={
              <Button onClick={() => setShowAddTier((v) => !v)}>
                {showAddTier ? "Close" : "Add tier"}
              </Button>
            }
          />

          {showAddTier ? (
            <CreateTierForm
              key={tierFormKey}
              onSubmit={handleCreateTier}
              isSubmitting={createTier.isPending}
              errorMessage={createTierError}
            />
          ) : null}

          {tierCount === 0 ? (
            <EmptyState
              title="No tiers yet"
              message="Add the first tier to build out this event."
              action={<Button onClick={() => setShowAddTier(true)}>Add tier</Button>}
            />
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
        </div>
      </div>
    </>
  );
}
