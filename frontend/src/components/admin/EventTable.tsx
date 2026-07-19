import Link from "next/link";

import { Button } from "@/src/components/ui/Button";
import { StatusBadge } from "@/src/components/ui/StatusBadge";
import { Table, THead, TBody, TR, TH, TD } from "@/src/components/ui/Table";
import type { EventInfo } from "@/src/types/api";

/** Format an optional ISO timestamp for display; "—" when absent. */
function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

/**
 * Events table (presentational). Actions are lifecycle-only and shown only when applicable:
 * Activate for a draft, End for a live event; ended events have no actions. The page owns the
 * mutations; `pendingId` disables the row whose action is in flight.
 */
export function EventTable({
  events,
  onActivate,
  onEnd,
  onRestart,
  onEdit,
  pendingId,
}: {
  events: EventInfo[];
  onActivate: (eventId: string) => void;
  onEnd: (eventId: string) => void;
  onRestart: (eventId: string) => void;
  onEdit: (eventId: string) => void;
  pendingId?: string | null;
}) {
  return (
    <Table>
      <THead>
        <TR>
          <TH>Name</TH>
          <TH>Status</TH>
          <TH>Starts at</TH>
          <TH>Ends at</TH>
          <TH className="text-right">Actions</TH>
        </TR>
      </THead>
      <TBody>
        {events.map((event) => {
          const busy = pendingId === event.id;
          return (
            <TR key={event.id}>
              <TD>
                <Link
                  href={`/admin/events/${event.id}`}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {event.name}
                </Link>
              </TD>
              <TD>
                <StatusBadge status={event.status} />
              </TD>
              <TD className="text-muted-foreground">{formatWhen(event.starts_at)}</TD>
              <TD className="text-muted-foreground">{formatWhen(event.ends_at)}</TD>
              <TD className="text-right">
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => onEdit(event.id)} disabled={busy}>
                    Edit
                  </Button>
                  {event.status === "draft" ? (
                    <Button size="sm" onClick={() => onActivate(event.id)} loading={busy}>
                      {busy ? "Activating…" : "Activate"}
                    </Button>
                  ) : null}
                  {event.status === "live" ? (
                    <Button variant="outline" size="sm" onClick={() => onEnd(event.id)} loading={busy}>
                      {busy ? "Ending…" : "End"}
                    </Button>
                  ) : null}
                  {event.status === "live" || event.status === "ended" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onRestart(event.id)}
                      disabled={busy}
                    >
                      Restart
                    </Button>
                  ) : null}
                </div>
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
