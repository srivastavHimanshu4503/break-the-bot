import { Spinner } from "@/src/components/ui/Spinner";

/** Full-area centered loading indicator (presentational). Uses the shared Spinner. */
export function LoadingOverlay({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      className="flex min-h-[40vh] items-center justify-center"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Spinner />
        {label}
      </div>
    </div>
  );
}
