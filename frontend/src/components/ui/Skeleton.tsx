import { cn } from "@/src/lib/cn";

/**
 * Skeleton primitive (design system): a shimmering placeholder block. Size it with height/width
 * classes (e.g. `<Skeleton className="h-24 w-full" />`).
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "relative overflow-hidden rounded-lg bg-surface-2",
        "after:absolute after:inset-0 after:-translate-x-full after:animate-shimmer",
        "after:bg-gradient-to-r after:from-transparent after:via-white/5 after:to-transparent",
        className,
      )}
    />
  );
}
