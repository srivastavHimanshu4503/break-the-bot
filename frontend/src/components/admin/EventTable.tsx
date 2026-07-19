import Link from "next/link";

import { Badge } from "@/src/components/Badge";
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
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="px-4 py-2 font-medium">Name</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 font-medium">Starts at</th>
            <th className="px-4 py-2 font-medium">Ends at</th>
            <th className="px-4 py-2 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {events.map((event) => {
            const busy = pendingId === event.id;
            return (
              <tr key={event.id}>
                <td className="px-4 py-2 text-sm">
                  <Link href={`/admin/events/${event.id}`} className="text-sky-400 hover:underline">
                    {event.name}
                  </Link>
                </td>
                <td className="px-4 py-2 text-sm">
                  <Badge variant={event.status === "live" ? "success" : "muted"}>
                    {event.status}
                  </Badge>
                </td>
                <td className="px-4 py-2 text-sm text-slate-400">{formatWhen(event.starts_at)}</td>
                <td className="px-4 py-2 text-sm text-slate-400">{formatWhen(event.ends_at)}</td>
                <td className="px-4 py-2 text-right text-sm">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(event.id)}
                      disabled={busy}
                      className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-60"
                    >
                      Edit
                    </button>
                    {event.status === "draft" ? (
                      <button
                        type="button"
                        onClick={() => onActivate(event.id)}
                        disabled={busy}
                        className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500 disabled:opacity-60"
                      >
                        {busy ? "Activating…" : "Activate"}
                      </button>
                    ) : null}
                    {event.status === "live" ? (
                      <button
                        type="button"
                        onClick={() => onEnd(event.id)}
                        disabled={busy}
                        className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-60"
                      >
                        {busy ? "Ending…" : "End"}
                      </button>
                    ) : null}
                    {event.status === "live" || event.status === "ended" ? (
                      <button
                        type="button"
                        onClick={() => onRestart(event.id)}
                        disabled={busy}
                        className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-60"
                      >
                        Restart
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
