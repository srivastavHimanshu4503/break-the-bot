/** Neutral loading placeholder (presentational). */
export function LoadingSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-32 animate-pulse rounded-xl bg-slate-800" />
      <div className="h-24 animate-pulse rounded-xl bg-slate-800" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
