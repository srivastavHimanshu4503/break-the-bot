"use client";

import { useEffect, useRef } from "react";

import { EventForm } from "@/src/components/admin/EventForm";
import type { EventInfo } from "@/src/types/api";

/** ISO timestamp → `datetime-local` input value (`YYYY-MM-DDTHH:mm`); "" when absent. */
function toDatetimeLocal(iso: string | null): string {
  return iso ? iso.slice(0, 16) : "";
}

/**
 * Lightweight modal for editing an event's name / start / end / story. Reuses the shared
 * `EventForm` (prefilled with the event's current values); the page owns the update mutation.
 * Keyboard-accessible: Escape cancels. Only editable fields are shown — status/lifecycle
 * actions stay in the events table.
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
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.querySelector("input")?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-event-title"
    >
      <div ref={cardRef} className="mt-10 w-full max-w-lg">
        <h2 id="edit-event-title" className="mb-3 text-lg font-semibold">
          Edit event
        </h2>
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
      </div>
    </div>
  );
}
