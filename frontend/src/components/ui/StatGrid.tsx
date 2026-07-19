import type { ReactNode } from "react";

import { cn } from "@/src/lib/cn";

/**
 * Responsive grid for StatCards. Keeps metric rows aligned to a single grid (1 col on small
 * screens, 2 on tablet, up to 4 on desktop) so no page re-derives metric layout. Layout only.
 */
export function StatGrid({
  children,
  columns = 4,
  className,
}: {
  children: ReactNode;
  columns?: 2 | 3 | 4;
  className?: string;
}) {
  const cols = {
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-2 lg:grid-cols-3",
    4: "sm:grid-cols-2 lg:grid-cols-4",
  }[columns];
  return <div className={cn("grid grid-cols-1 gap-4", cols, className)}>{children}</div>;
}
