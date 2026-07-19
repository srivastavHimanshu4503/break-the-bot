import { Skeleton } from "@/src/components/ui/Skeleton";

/** Neutral loading placeholder (presentational). Uses the design-system Skeleton shimmer. */
export function LoadingSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-24 w-full" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
