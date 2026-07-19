import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { FormMessage } from "@/src/components/ui/Form";
import { StatusBadge } from "@/src/components/ui/StatusBadge";
import type { EventInfo } from "@/src/types/api";

/**
 * Shows the live event and a prominent "Enter Competition" action (the not-enrolled state).
 * Presentational: it receives the event and callbacks; it holds no data-fetching logic.
 */
export function EventCard({
  event,
  onEnter,
  isEntering,
  errorMessage,
}: {
  event: EventInfo;
  onEnter: () => void;
  isEntering: boolean;
  errorMessage?: string | null;
}) {
  return (
    <Card className="p-6">
      <div className="flex items-center gap-2">
        <p className="text-xs uppercase tracking-wide text-subtle-foreground">Live event</p>
        <StatusBadge status={event.status} />
      </div>
      <h2 className="mt-1 text-xl font-semibold text-foreground">{event.name}</h2>

      <Button type="button" onClick={onEnter} loading={isEntering} className="mt-4">
        {isEntering ? "Entering…" : "Enter Competition"}
      </Button>

      {errorMessage ? (
        <div className="mt-2">
          <FormMessage>{errorMessage}</FormMessage>
        </div>
      ) : null}
    </Card>
  );
}
