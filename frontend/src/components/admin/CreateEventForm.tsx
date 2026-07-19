"use client";

import { useState } from "react";

/**
 * Create-event form (presentational, holds only its inputs). Name is required; start/end are
 * optional (`datetime-local`). Emits values via `onSubmit`; the page runs the mutation, shows a
 * toast, and resets the form.
 */
export function CreateEventForm({
  onSubmit,
  isSubmitting,
  errorMessage,
}: {
  onSubmit: (name: string, startsAt: string, endsAt: string, story: string) => void;
  isSubmitting: boolean;
  errorMessage?: string | null;
}) {
  const [name, setName] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [story, setStory] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || isSubmitting) return;
    onSubmit(name.trim(), startsAt, endsAt, story);
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div className="space-y-1">
        <label htmlFor="event-name" className="text-sm text-slate-300">
          Name
        </label>
        <input
          id="event-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={200}
          className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="event-starts" className="text-sm text-slate-300">
            Starts at <span className="text-slate-500">(optional)</span>
          </label>
          <input
            id="event-starts"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="event-ends" className="text-sm text-slate-300">
            Ends at <span className="text-slate-500">(optional)</span>
          </label>
          <input
            id="event-ends"
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="event-story" className="text-sm text-slate-300">
          Story <span className="text-slate-500">(optional mission briefing)</span>
        </label>
        <textarea
          id="event-story"
          value={story}
          onChange={(e) => setStory(e.target.value)}
          rows={5}
          placeholder="Shown to participants before the first tier. Leave blank for none."
          className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500"
        />
      </div>

      {errorMessage ? (
        <p role="alert" className="text-sm text-red-400">
          {errorMessage}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting || name.trim().length === 0}
        className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-60"
      >
        {isSubmitting ? "Creating…" : "Create event"}
      </button>
    </form>
  );
}
