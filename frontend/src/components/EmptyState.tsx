import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

/**
 * Neutral empty state (presentational): an icon, a title, an optional message, and an optional
 * action. Standard spacing so every "nothing here yet" surface looks identical.
 */
export function EmptyState({
  title,
  message,
  action,
  icon,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-surface/50 p-10 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {message ? (
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>
      ) : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}
