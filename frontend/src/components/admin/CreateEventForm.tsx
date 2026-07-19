"use client";

import { EventForm } from "@/src/components/admin/EventForm";

/**
 * Create-event form — a thin wrapper around the shared `EventForm` (create labels, no prefill).
 * Kept as its own component so the events page's create section stays unchanged.
 */
export function CreateEventForm({
  onSubmit,
  isSubmitting,
  errorMessage,
}: {
  onSubmit: (name: string, startsAt: string, endsAt: string, story: string) => void;
  isSubmitting: boolean;
  errorMessage?: string | null;
}) {
  return (
    <EventForm
      onSubmit={onSubmit}
      isSubmitting={isSubmitting}
      errorMessage={errorMessage}
      submitLabel="Create event"
      submittingLabel="Creating…"
    />
  );
}
