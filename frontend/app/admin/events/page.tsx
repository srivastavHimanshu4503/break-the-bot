"use client";

/**
 * Admin event management (existing APIs only): list events, create a draft, activate (→ live),
 * end (→ ended). Orchestration only — data access is via hooks → services. Success surfaces a
 * toast and refreshes the list (via query invalidation); activate/end failures (e.g. 409
 * "another event is already live") show an error toast with the friendly backend message.
 */

import { useState } from "react";

import { CreateEventForm } from "@/src/components/admin/CreateEventForm";
import { EventTable } from "@/src/components/admin/EventTable";
import { RestartEventDialog } from "@/src/components/admin/RestartEventDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { LoadingOverlay } from "@/src/components/LoadingOverlay";
import { SectionHeader } from "@/src/components/SectionHeader";
import { useToast } from "@/src/components/ToastProvider";
import { useActivateEvent } from "@/src/hooks/useActivateEvent";
import { useAdminEvents } from "@/src/hooks/useAdminEvents";
import { useCreateEvent } from "@/src/hooks/useCreateEvent";
import { useEndEvent } from "@/src/hooks/useEndEvent";
import { useRestartEvent } from "@/src/hooks/useRestartEvent";
import { apiErrorMessage } from "@/src/lib/apiFetch";
import type { EventInfo } from "@/src/types/api";

export default function AdminEventsPage() {
  const events = useAdminEvents();
  const create = useCreateEvent();
  const activate = useActivateEvent();
  const end = useEndEvent();
  const restart = useRestartEvent();
  const { showToast } = useToast();
  const [formKey, setFormKey] = useState(0);
  const [restartTarget, setRestartTarget] = useState<EventInfo | null>(null);

  function handleCreate(name: string, startsAt: string, endsAt: string, story: string) {
    create.mutate(
      {
        name,
        startsAt: startsAt || undefined,
        endsAt: endsAt || undefined,
        story: story || undefined,
      },
      {
        onSuccess: () => {
          showToast("Event created.");
          setFormKey((k) => k + 1);
        },
      },
    );
  }

  function handleActivate(eventId: string) {
    activate.mutate(eventId, {
      onSuccess: () => showToast("Event activated."),
      onError: (err) => showToast(apiErrorMessage(err, "Could not activate the event."), "error"),
    });
  }

  function handleEnd(eventId: string) {
    end.mutate(eventId, {
      onSuccess: () => showToast("Event ended."),
      onError: (err) => showToast(apiErrorMessage(err, "Could not end the event."), "error"),
    });
  }

  function handleRestartClick(eventId: string) {
    const target = (events.data ?? []).find((e) => e.id === eventId) ?? null;
    setRestartTarget(target); // opens the confirmation dialog
  }

  function handleRestartConfirm() {
    if (!restartTarget) return;
    restart.mutate(restartTarget.id, {
      onSuccess: () => {
        showToast("Event restarted.");
        setRestartTarget(null);
      },
      onError: (err) => showToast(apiErrorMessage(err, "Could not restart the event."), "error"),
    });
  }

  const createError = create.isError ? apiErrorMessage(create.error, "Could not create the event.") : null;
  const restartError = restart.isError
    ? apiErrorMessage(restart.error, "Could not restart the event.")
    : null;
  const pendingId = activate.isPending
    ? activate.variables
    : end.isPending
      ? end.variables
      : restart.isPending
        ? restart.variables
        : null;

  return (
    <main className="space-y-8">
      <section>
        <SectionHeader title="Create event" />
        <CreateEventForm
          key={formKey}
          onSubmit={handleCreate}
          isSubmitting={create.isPending}
          errorMessage={createError}
        />
      </section>

      <section>
        <SectionHeader title="Events" />
        {events.isPending ? (
          <LoadingOverlay label="Loading events…" />
        ) : events.isError ? (
          <ErrorState message="We couldn't load events." onRetry={() => void events.refetch()} />
        ) : (events.data ?? []).length === 0 ? (
          <EmptyState title="No events yet" message="Create one using the form above." />
        ) : (
          <EventTable
            events={events.data}
            onActivate={handleActivate}
            onEnd={handleEnd}
            onRestart={handleRestartClick}
            pendingId={pendingId}
          />
        )}
      </section>

      {restartTarget ? (
        <RestartEventDialog
          eventName={restartTarget.name}
          isRestarting={restart.isPending}
          errorMessage={restartError}
          onConfirm={handleRestartConfirm}
          onCancel={() => setRestartTarget(null)}
        />
      ) : null}
    </main>
  );
}
