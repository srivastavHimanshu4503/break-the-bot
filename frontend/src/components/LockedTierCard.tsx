import { StatusBadge } from "@/src/components/ui/StatusBadge";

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
      className="cursor-not-allowed rounded-xl border border-dashed border-border bg-surface/40 p-5 opacity-60"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-subtle-foreground">Locked</span>
        <StatusBadge status="locked" />
      </div>
      <h3 className="mt-2 text-base font-semibold text-muted-foreground">Next tier</h3>
      <p className="mt-1 text-sm text-subtle-foreground">Solve your current tier to unlock more.</p>
    </div>
  );
}
