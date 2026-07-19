"use client";

import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";

/**
 * Shown once after a participant is created: the generated one-time password to hand off. The
 * password is never persisted client-side; closing the dialog discards it (the list has already
 * refreshed in the background). Built on the shared Dialog primitive (Escape/scrim close, focus).
 */
export function OneTimePasswordDialog({
  username,
  password,
  onClose,
}: {
  username: string;
  password: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      title="Participant created"
      description="Share these credentials with the participant. The password is shown only once."
      onClose={onClose}
      className="max-w-md"
      footer={
        <Button type="button" onClick={onClose}>
          Done
        </Button>
      }
    >
      <dl className="space-y-2 rounded-lg border border-border bg-surface-2 p-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Username</dt>
          <dd className="font-medium text-foreground">{username}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">One-time password</dt>
          <dd className="font-mono text-foreground">{password}</dd>
        </div>
      </dl>
    </Dialog>
  );
}
