import type { ReactNode } from "react";

import { cn } from "@/src/lib/cn";

/**
 * A horizontal bar for placing above tables, lists, or forms: an optional title/description on
 * the left, and a right-aligned cluster for a search slot, filters, and actions. Layout only —
 * it does not wire search or filtering; callers pass their own controls. Wraps to a stacked
 * layout on narrow viewports.
 */
export function ActionBar({
  title,
  description,
  actions,
  filters,
  search,
  className,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  filters?: ReactNode;
  search?: ReactNode;
  className?: string;
}) {
  const hasText = Boolean(title || description);
  const hasControls = Boolean(search || filters || actions);

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      {hasText ? (
        <div className="space-y-0.5">
          {title ? (
            <h3 className="text-base font-semibold text-foreground">{title}</h3>
          ) : null}
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
      ) : null}
      {hasControls ? (
        <div className="flex flex-wrap items-center gap-2">
          {search}
          {filters}
          {actions}
        </div>
      ) : null}
    </div>
  );
}
