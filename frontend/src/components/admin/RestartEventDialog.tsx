"use client";

import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";
import { FormMessage } from "@/src/components/ui/Form";

/**
 * Destructive confirmation for restarting an event. Restart clears all gameplay progress
 * (completions, chat history, hint reveals) for this event and re-opens it LIVE; it does NOT
 * remove participants. Built on the shared Dialog primitive (Escape/scrim close, focus).
 */
export function RestartEventDialog({
  eventName,
  isRestarting,
  errorMessage,
  onConfirm,
  onCancel,
}: {
  eventName: string;
  isRestarting: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog
      title={`Restart “${eventName}”?`}
      onClose={onCancel}
      className="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onCancel} disabled={isRestarting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={isRestarting}>
            {isRestarting ? "Restarting…" : "Restart event"}
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">
        This clears all gameplay progress for this event — tier completions, chat history, and
        revealed hints — and re-opens it as{" "}
        <span className="font-medium text-foreground">live</span>. Tiers, hints, flags, and
        participants are kept. This cannot be undone.
      </p>
      {errorMessage ? (
        <div className="mt-3">
          <FormMessage>{errorMessage}</FormMessage>
        </div>
      ) : null}
    </Dialog>
  );
}
