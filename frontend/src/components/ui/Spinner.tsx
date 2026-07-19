import { cn } from "@/src/lib/cn";

/** Indeterminate spinner (design-system primitive). Sized via Tailwind height/width classes. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        "inline-block h-4 w-4 animate-spin rounded-full border-2 border-border-strong border-t-foreground",
        className,
      )}
    />
  );
}
