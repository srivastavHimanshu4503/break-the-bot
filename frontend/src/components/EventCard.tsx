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
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
      <p className="text-xs uppercase tracking-wide text-slate-500">Live event</p>
      <h2 className="mt-1 text-xl font-semibold">{event.name}</h2>
      <p className="mt-1 text-sm text-slate-400">Status: {event.status}</p>

      <button
        type="button"
        onClick={onEnter}
        disabled={isEntering}
        className="mt-4 rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-60"
      >
        {isEntering ? "Entering…" : "Enter Competition"}
      </button>

      {errorMessage ? (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
