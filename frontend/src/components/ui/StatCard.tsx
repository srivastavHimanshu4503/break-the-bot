import type { ReactNode } from "react";

import { cn } from "@/src/lib/cn";
import { Card } from "@/src/components/ui/Card";

/**
 * Generic metric card (design system): a labelled value with optional icon, badge, description,
 * and trend line. Purely presentational — no business logic, no data fetching. Use for metrics
 * like Participants, Completed, Score, or Live Event.
 */
export function StatCard({
  title,
  value,
  description,
  icon,
  badge,
  trend,
  className,
}: {
  title: string;
  value: ReactNode;
  description?: string;
  icon?: ReactNode;
  badge?: ReactNode;
  trend?: { direction: "up" | "down" | "neutral"; label: string };
  className?: string;
}) {
  const trendColor =
    trend?.direction === "up"
      ? "text-success-foreground"
      : trend?.direction === "down"
        ? "text-danger-foreground"
        : "text-muted-foreground";

  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wide text-subtle-foreground">
          {title}
        </p>
        {icon ? <span className="text-muted-foreground">{icon}</span> : null}
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-2">
        <span className="break-words text-2xl font-semibold tracking-tight text-foreground">
          {value}
        </span>
        {badge}
      </div>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      {trend ? <p className={cn("mt-1 text-xs font-medium", trendColor)}>{trend.label}</p> : null}
    </Card>
  );
}
