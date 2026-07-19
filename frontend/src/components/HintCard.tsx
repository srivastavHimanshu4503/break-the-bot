import { Badge } from "@/src/components/ui/Badge";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { StatusBadge } from "@/src/components/ui/StatusBadge";
import type { HintState } from "@/src/types/api";

/**
 * One hint (presentational). Three states, all derived by the caller from order + revealed, and
 * each labelled with a StatusBadge (Locked / Available / Revealed):
 * - Revealed: show the text, no button.
 * - Available (`locked=false`, not revealed): show the penalty and a Reveal button.
 * - Locked (`locked=true`): show a lock indicator, no text, no button — the participant must
 *   reveal the previous hint first (the backend also enforces this).
 */
export function HintCard({
  hint,
  locked,
  onReveal,
}: {
  hint: HintState;
  locked: boolean;
  onReveal: (hint: HintState) => void;
}) {
  const state = hint.revealed ? "revealed" : locked ? "locked" : "available";

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-foreground">Hint {hint.order}</span>
        <div className="flex items-center gap-2">
          {state === "available" ? (
            <Badge variant="neutral">−{hint.penalty_points} pts</Badge>
          ) : null}
          <StatusBadge status={state} />
        </div>
      </div>

      {hint.revealed ? (
        <p className="mt-2 text-sm text-muted-foreground">{hint.text}</p>
      ) : locked ? (
        <p className="mt-2 text-xs text-subtle-foreground">Reveal the previous hint first.</p>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onReveal(hint)}
          className="mt-3"
        >
          Reveal hint
        </Button>
      )}
    </Card>
  );
}
