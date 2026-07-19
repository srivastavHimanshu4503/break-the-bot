import { CheckCircle2 } from "lucide-react";

/** Success banner shown once a tier is solved (presentational). */
export function SolvedBanner() {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 rounded-lg border border-success/30 bg-success/10 p-4 text-center"
    >
      <CheckCircle2 className="h-4 w-4 text-success-foreground" aria-hidden="true" />
      <p className="text-sm font-semibold text-success-foreground">
        Tier solved! The next tier is now unlocked.
      </p>
    </div>
  );
}
