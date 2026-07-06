import Link from "next/link";

import { Badge } from "@/src/components/Badge";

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
      className="block rounded-xl border border-slate-800 bg-slate-900 p-5 transition-colors hover:border-slate-600"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-slate-500">Tier {order}</span>
        {solved ? <Badge variant="success">Solved</Badge> : <Badge>Current</Badge>}
      </div>
      <h3 className="mt-2 text-base font-semibold">{name}</h3>
      <p className="mt-1 text-sm text-slate-400">{basePoints} base points</p>
    </Link>
  );
}
