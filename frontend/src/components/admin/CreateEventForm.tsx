"use client";

import { EventForm } from "@/src/components/admin/EventForm";
import { Card } from "@/src/components/ui/Card";

/**
 * Create-event form — a thin wrapper around the shared `EventForm` (create labels, no prefill),
 * wrapped in a Card so the create section reads as a standalone panel. All field logic lives in
 * EventForm.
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
    <Card className="p-6">
      <EventForm
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        errorMessage={errorMessage}
        submitLabel="Create event"
        submittingLabel="Creating…"
      />
    </Card>
  );
}
