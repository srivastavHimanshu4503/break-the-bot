/**
 * Simple accessible progress bar (presentational). `max` is optional: without a known total
 * (e.g. the tier count isn't fetched in this phase) it renders a full accent bar with the value
 * as its caption — a later phase can pass a real `max` for a proportional fill.
 */
export function ProgressBar({
  value,
  max,
  label,
}: {
  value: number;
  max?: number;
  label?: string;
}) {
  const pct = max && max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 100;
  return (
    <div>
      {label ? <p className="mb-1 text-xs text-muted-foreground">{label}</p> : null}
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max ?? value}
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
