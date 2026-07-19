import { AlertTriangle } from "lucide-react";

import { Button } from "@/src/components/ui/Button";

/**
 * Error banner with an optional retry action (presentational). Used for 5xx-class failures.
 * Icon + message + retry are laid out with standard spacing so every error surface matches.
 */
export function ErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-xl border border-danger/30 bg-danger/10 p-6 text-center"
    >
      <AlertTriangle className="h-6 w-6 text-danger-foreground" aria-hidden="true" />
      <p className="mt-2 text-sm text-danger-foreground">{message ?? "Something went wrong."}</p>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="mt-3 border-danger/40 text-danger-foreground hover:bg-danger/15"
        >
          Retry
        </Button>
      ) : null}
    </div>
  );
}
