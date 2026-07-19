"use client";

import { useId, useState } from "react";

import { Button } from "@/src/components/ui/Button";
import { Field, FormActions, FormMessage } from "@/src/components/ui/Form";
import { Input } from "@/src/components/ui/Input";
import { Textarea } from "@/src/components/ui/Textarea";

/** Prefill values for edit mode (datetime-local strings for the date inputs). */
export type EventFormInitialValues = {
  name: string;
  startsAt: string;
  endsAt: string;
  story: string;
};

/**
 * Reusable event form (presentational, holds only its inputs), shared by create and edit. It is
 * chrome-less — the caller supplies the surrounding surface (a Card on the create page, the
 * Dialog body on the edit modal). Name is required; start/end (`datetime-local`) and story are
 * optional. Emits values via `onSubmit`; the caller runs the mutation. Blank story is left to the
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

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Name" htmlFor={id("name")} required>
        <Input
          id={id("name")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={200}
        />
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Starts at" htmlFor={id("starts")} optional>
          <Input
            id={id("starts")}
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
        </Field>
        <Field label="Ends at" htmlFor={id("ends")} optional>
          <Input
            id={id("ends")}
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
          />
        </Field>
      </div>

      <Field
        label="Story"
        htmlFor={id("story")}
        optional
        hint="Shown to participants before the first tier. Leave blank for none."
      >
        <Textarea
          id={id("story")}
          value={story}
          onChange={(e) => setStory(e.target.value)}
          rows={5}
        />
      </Field>

      {errorMessage ? <FormMessage>{errorMessage}</FormMessage> : null}

      <FormActions>
        <Button type="submit" loading={isSubmitting} disabled={name.trim().length === 0}>
          {isSubmitting ? submittingLabel : submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </FormActions>
    </form>
  );
}
