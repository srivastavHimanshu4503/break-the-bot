"use client";

import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";
import { FormMessage } from "@/src/components/ui/Form";
import type { HintState } from "@/src/types/api";

/**
 * Confirmation dialog shown before a hint is revealed. It never calls the API itself — it emits
 * `onConfirm`, and the page runs the mutation. It stays open on error so the inline message is
 * visible and the user can retry or cancel. Built on the shared Dialog primitive (overlay,
 * blur, scale-in, Escape, focus).
 */
export function RevealHintDialog({
  hint,
  isRevealing,
  errorMessage,
  onConfirm,
  onCancel,
}: {
  hint: HintState;
  isRevealing: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog
      title="Reveal this hint?"
      description={`This applies a penalty of ${hint.penalty_points} points if you solve this tier.`}
      onClose={onCancel}
      className="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onCancel} disabled={isRevealing}>
            Cancel
          </Button>
          <Button onClick={onConfirm} loading={isRevealing}>
            {isRevealing ? "Revealing…" : "Reveal hint"}
          </Button>
        </>
      }
    >
      {errorMessage ? <FormMessage>{errorMessage}</FormMessage> : null}
    </Dialog>
  );
}
