/** Full-area centered loading indicator (presentational). Used for initial page loads. */
export function LoadingOverlay({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-border-strong border-t-foreground" />
        {label}
      </div>
    </div>
  );
}
