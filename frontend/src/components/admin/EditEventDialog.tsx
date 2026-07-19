"use client";

import { EventForm } from "@/src/components/admin/EventForm";
import { Dialog } from "@/src/components/ui/Dialog";
import type { EventInfo } from "@/src/types/api";

/** ISO timestamp → `datetime-local` input value (`YYYY-MM-DDTHH:mm`); "" when absent. */
function toDatetimeLocal(iso: string | null): string {
  return iso ? iso.slice(0, 16) : "";
}

/**
 * Lightweight modal for editing an event's name / start / end / story. Reuses the shared
 * `EventForm` (prefilled with the event's current values); the page owns the update mutation.
 * Built on the shared Dialog primitive (Escape/scrim close, focus). Only editable fields are
 * shown — status/lifecycle actions stay in the events table.
 */
export function EditEventDialog({
  event,
  onSubmit,
  isSubmitting,
  errorMessage,
  onCancel,
}: {
  event: EventInfo;
  onSubmit: (name: string, startsAt: string, endsAt: string, story: string) => void;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
}) {
  return (
    <Dialog title="Edit event" onClose={onCancel}>
      <EventForm
        initialValues={{
          name: event.name,
          startsAt: toDatetimeLocal(event.starts_at),
          endsAt: toDatetimeLocal(event.ends_at),
          story: event.story ?? "",
        }}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        errorMessage={errorMessage}
        submitLabel="Save"
        submittingLabel="Saving…"
        onCancel={onCancel}
      />
    </Dialog>
  );
}
