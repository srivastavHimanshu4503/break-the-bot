import { ProgressBar } from "@/src/components/ProgressBar";

/**
 * Shows the enrolled participant's standing: event name, current unlocked tier, and total
 * score. Presentational — values are passed in as props.
 */
export function ProgressCard({
  eventName,
  currentUnlockedTier,
  totalScore,
}: {
  eventName: string;
  currentUnlockedTier: number;
  totalScore: number;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
      <p className="text-xs uppercase tracking-wide text-slate-500">You&apos;re in</p>
      <h2 className="mt-1 text-xl font-semibold">{eventName}</h2>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div className="rounded-lg bg-slate-950 p-4">
          <p className="text-xs text-slate-400">Current tier</p>
          <p className="mt-1 text-2xl font-semibold">{currentUnlockedTier}</p>
        </div>
        <div className="rounded-lg bg-slate-950 p-4">
          <p className="text-xs text-slate-400">Total score</p>
          <p className="mt-1 text-2xl font-semibold">{totalScore}</p>
        </div>
      </div>

      <div className="mt-4">
        <ProgressBar value={currentUnlockedTier} label={`Reached tier ${currentUnlockedTier}`} />
      </div>
    </div>
  );
}
