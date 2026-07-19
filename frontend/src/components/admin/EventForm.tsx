"use client";

import { useId, useState } from "react";

/** Prefill values for edit mode (datetime-local strings for the date inputs). */
export type EventFormInitialValues = {
  name: string;
  startsAt: string;
  endsAt: string;
  story: string;
};

/**
 * Reusable event form (presentational, holds only its inputs), shared by create and edit. Name
 * is required; start/end (`datetime-local`) and story are optional. Emits values via `onSubmit`;
 * the caller runs the mutation, shows a toast, and closes/refreshes. Blank story is left to the
 * backend to normalize to NULL.
 */
export function EventForm({
  initialValues,
  onSubmit,
  isSubmitting,
  errorMessage,
  submitLabel,
  submittingLabel,
  onCancel,
}: {
  initialValues?: EventFormInitialValues;
  onSubmit: (name: string, startsAt: string, endsAt: string, story: string) => void;
  isSubmitting: boolean;
  errorMessage?: string | null;
  submitLabel: string;
  submittingLabel: string;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initialValues?.name ?? "");
  const [startsAt, setStartsAt] = useState(initialValues?.startsAt ?? "");
  const [endsAt, setEndsAt] = useState(initialValues?.endsAt ?? "");
  const [story, setStory] = useState(initialValues?.story ?? "");
  const uid = useId();
  const id = (suffix: string) => `${uid}-${suffix}`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || isSubmitting) return;
    onSubmit(name.trim(), startsAt, endsAt, story);
  }

  const field =
    "w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500";

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div className="space-y-1">
        <label htmlFor={id("name")} className="text-sm text-slate-300">
          Name
        </label>
        <input
          id={id("name")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={200}
          className={field}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={id("starts")} className="text-sm text-slate-300">
            Starts at <span className="text-slate-500">(optional)</span>
          </label>
          <input
            id={id("starts")}
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className={field}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={id("ends")} className="text-sm text-slate-300">
            Ends at <span className="text-slate-500">(optional)</span>
          </label>
          <input
            id={id("ends")}
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
            className={field}
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor={id("story")} className="text-sm text-slate-300">
          Story <span className="text-slate-500">(optional mission briefing)</span>
        </label>
        <textarea
          id={id("story")}
          value={story}
          onChange={(e) => setStory(e.target.value)}
          rows={5}
          placeholder="Shown to participants before the first tier. Leave blank for none."
          className={field}
        />
      </div>

      {errorMessage ? (
        <p role="alert" className="text-sm text-red-400">
          {errorMessage}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isSubmitting || name.trim().length === 0}
          className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-60"
        >
          {isSubmitting ? submittingLabel : submitLabel}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
          >
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
