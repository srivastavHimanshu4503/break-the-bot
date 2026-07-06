import { Badge } from "@/src/components/Badge";

/**
 * A disabled, non-navigating placeholder shown when further tiers are gated behind the
 * participant's current tier. The backend's gated list only returns *unlocked* tiers, so we
 * cannot render specific locked tiers — this communicates that progression continues without
 * fabricating tier data.
 */
export function LockedTierCard() {
  return (
    <div
      aria-disabled="true"
      className="cursor-not-allowed rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-5 opacity-60"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-slate-600">Locked</span>
        <Badge variant="muted">Locked</Badge>
      </div>
      <h3 className="mt-2 text-base font-semibold text-slate-400">Next tier</h3>
      <p className="mt-1 text-sm text-slate-500">Solve your current tier to unlock more.</p>
    </div>
  );
}
