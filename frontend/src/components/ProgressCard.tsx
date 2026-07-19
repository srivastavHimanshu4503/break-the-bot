import { ProgressBar } from "@/src/components/ProgressBar";
import { Card } from "@/src/components/ui/Card";
import { StatCard } from "@/src/components/ui/StatCard";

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
    <Card className="p-6">
      <p className="text-xs uppercase tracking-wide text-subtle-foreground">You&apos;re in</p>
      <h2 className="mt-1 text-xl font-semibold text-foreground">{eventName}</h2>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <StatCard title="Current tier" value={currentUnlockedTier} />
        <StatCard title="Total score" value={totalScore} />
      </div>

      <div className="mt-4">
        <ProgressBar value={currentUnlockedTier} label={`Reached tier ${currentUnlockedTier}`} />
      </div>
    </Card>
  );
}
