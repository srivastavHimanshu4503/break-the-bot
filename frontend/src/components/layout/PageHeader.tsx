import type { ReactNode } from "react";

import { cn } from "@/src/lib/cn";

/**
 * Page-level heading block: an optional eyebrow/kicker, the page title (the single <h1> for the
 * route), an optional description, and an optional right-aligned action/nav area. Establishes a
 * consistent title → description hierarchy and a consistent gap down to the page content, so no
 * screen re-derives that spacing itself. On narrow viewports the actions wrap below the title.
 */
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="space-y-1">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-subtle-foreground">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? (
        <div className="flex flex-shrink-0 flex-wrap items-center gap-3">{actions}</div>
      ) : null}
    </div>
  );
}
