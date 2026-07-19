/** Neutral empty state with an optional action (presentational). */
export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-surface/50 p-10 text-center">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {message ? (
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
