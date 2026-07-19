import Link from "next/link";

import { StatusBadge } from "@/src/components/ui/StatusBadge";

/**
 * A single unlocked tier (presentational). Navigates to /tier/[order]. `solved` is computed by
 * the caller from progress and only drives the badge — the card holds no gating logic.
 */
export function TierCard({
  order,
  name,
  basePoints,
  solved,
}: {
  order: number;
  name: string;
  basePoints: number;
  solved: boolean;
}) {
  return (
    <Link
      href={`/tier/${order}`}
      className="block rounded-xl border border-border bg-surface p-5 shadow-card transition-colors hover:border-border-strong"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-subtle-foreground">Tier {order}</span>
        <StatusBadge status={solved ? "solved" : "current"} />
      </div>
      <h3 className="mt-2 text-base font-semibold text-foreground">{name}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{basePoints} base points</p>
    </Link>
  );
}
