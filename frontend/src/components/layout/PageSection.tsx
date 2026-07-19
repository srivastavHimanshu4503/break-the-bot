import type { ReactNode } from "react";

import { cn } from "@/src/lib/cn";

/**
 * A content section with a consistent internal rhythm and an optional section header
 * (title / description / actions). Use it to group cards, tables, or forms under a sub-heading
 * without re-deriving spacing on every page. When no title/actions are given it is simply a
 * consistently-spaced <section> wrapper.
 */
export function PageSection({
  title,
  description,
  actions,
  className,
  children,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const hasHeader = Boolean(title || actions);

  return (
    <section className={cn("space-y-4", className)}>
      {hasHeader ? (
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-0.5">
            {title ? (
              <h2 className="text-lg font-semibold tracking-tight text-foreground">{title}</h2>
            ) : null}
            {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
          </div>
          {actions ? (
            <div className="flex flex-shrink-0 items-center gap-2">{actions}</div>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
