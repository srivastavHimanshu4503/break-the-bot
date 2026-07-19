"use client";

/**
 * Admin event management (existing APIs only): list events, create a draft, activate (→ live),
 * end (→ ended). Orchestration only — data access is via hooks → services. Success surfaces a
 * toast and refreshes the list (via query invalidation); activate/end failures (e.g. 409
 * "another event is already live") show an error toast with the friendly backend message.
 */

import { useState } from "react";

import { CreateEventForm } from "@/src/components/admin/CreateEventForm";
import { EditEventDialog } from "@/src/components/admin/EditEventDialog";
import { EventTable } from "@/src/components/admin/EventTable";
import { RestartEventDialog } from "@/src/components/admin/RestartEventDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { PageHeader } from "@/src/components/layout";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { ActionBar } from "@/src/components/ui/ActionBar";
import { Button } from "@/src/components/ui/Button";
import { Input, fieldClassName } from "@/src/components/ui/Input";
import { useToast } from "@/src/components/ToastProvider";
import { useActivateEvent } from "@/src/hooks/useActivateEvent";
import { useAdminEvents } from "@/src/hooks/useAdminEvents";
import { useCreateEvent } from "@/src/hooks/useCreateEvent";
import { useEndEvent } from "@/src/hooks/useEndEvent";
import { useRestartEvent } from "@/src/hooks/useRestartEvent";
import { useUpdateEvent } from "@/src/hooks/useUpdateEvent";
import { apiErrorMessage } from "@/src/lib/apiFetch";
import type { EventInfo } from "@/src/types/api";

export default function AdminEventsPage() {
  const events = useAdminEvents();
  const create = useCreateEvent();
  const activate = useActivateEvent();
  const end = useEndEvent();
  const restart = useRestartEvent();
  const update = useUpdateEvent();
  const { showToast } = useToast();
  const [formKey, setFormKey] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [restartTarget, setRestartTarget] = useState<EventInfo | null>(null);
  const [editTarget, setEditTarget] = useState<EventInfo | null>(null);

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
          setShowCreate(false); // collapse the create panel after a successful create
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

  function handleEditClick(eventId: string) {
    const target = (events.data ?? []).find((e) => e.id === eventId) ?? null;
    setEditTarget(target); // opens the edit modal
  }

  function handleEditSubmit(name: string, startsAt: string, endsAt: string, story: string) {
    if (!editTarget) return;
    update.mutate(
      {
        eventId: editTarget.id,
        name,
        startsAt: startsAt || undefined,
        endsAt: endsAt || undefined,
        story: story || undefined,
      },
      {
        onSuccess: () => {
          showToast("Event updated.");
          setEditTarget(null); // close editor; the list refreshes via query invalidation
        },
        onError: (err) => showToast(apiErrorMessage(err, "Could not update the event."), "error"),
      },
    );
  }

  const createError = create.isError ? apiErrorMessage(create.error, "Could not create the event.") : null;
  const restartError = restart.isError
    ? apiErrorMessage(restart.error, "Could not restart the event.")
    : null;
  const updateError = update.isError
    ? apiErrorMessage(update.error, "Could not update the event.")
    : null;
  const pendingId = activate.isPending
    ? activate.variables
    : end.isPending
      ? end.variables
      : restart.isPending
        ? restart.variables
        : null;

  return (
    <>
      <PageHeader title="Events" description="Create events and manage their lifecycle." />

      <div className="space-y-6">
        <ActionBar
          title="All events"
          description={events.data ? `${events.data.length} total` : undefined}
          actions={
            <Button onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Close" : "Create event"}
            </Button>
          }
        />

        {showCreate ? (
          <CreateEventForm
            key={formKey}
            onSubmit={handleCreate}
            isSubmitting={create.isPending}
            errorMessage={createError}
          />
        ) : null}

        {events.isPending ? (
          <LoadingSkeleton />
        ) : events.isError ? (
          <ErrorState message="We couldn't load events." onRetry={() => void events.refetch()} />
        ) : (events.data ?? []).length === 0 ? (
          <EmptyState
            title="No events yet"
            message="Create your first event to start a competition."
            action={<Button onClick={() => setShowCreate(true)}>Create event</Button>}
          />
        ) : (
          <>
            {/* Filters area — visual slot only; search/filtering is not wired in this phase. */}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                type="search"
                placeholder="Search events…"
                aria-label="Search events"
                disabled
                className="sm:max-w-xs"
              />
              <select
                aria-label="Filter by status"
                disabled
                className={`${fieldClassName} sm:max-w-[12rem]`}
                defaultValue="all"
              >
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="live">Live</option>
                <option value="ended">Ended</option>
              </select>
            </div>

            <EventTable
              events={events.data}
              onActivate={handleActivate}
              onEnd={handleEnd}
              onRestart={handleRestartClick}
              onEdit={handleEditClick}
              pendingId={pendingId}
            />
          </>
        )}
      </div>

      {restartTarget ? (
        <RestartEventDialog
          eventName={restartTarget.name}
          isRestarting={restart.isPending}
          errorMessage={restartError}
          onConfirm={handleRestartConfirm}
          onCancel={() => setRestartTarget(null)}
        />
      ) : null}

      {editTarget ? (
        <EditEventDialog
          event={editTarget}
          onSubmit={handleEditSubmit}
          isSubmitting={update.isPending}
          errorMessage={updateError}
          onCancel={() => setEditTarget(null)}
        />
      ) : null}
    </>
  );
}
