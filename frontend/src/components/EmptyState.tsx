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
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      {message ? <p className="mt-1 text-sm text-slate-400">{message}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
