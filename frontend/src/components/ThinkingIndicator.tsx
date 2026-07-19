import { Spinner } from "@/src/components/ui/Spinner";

/** Shown while the assistant's reply is in flight (presentational). */
export function ThinkingIndicator() {
  return (
    <div className="flex justify-start" aria-live="polite">
      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-muted-foreground">
        <Spinner className="h-3.5 w-3.5" />
        AI is thinking…
      </div>
    </div>
  );
}
