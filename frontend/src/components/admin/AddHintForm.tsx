"use client";

import { useId, useState } from "react";

import { Button } from "@/src/components/ui/Button";
import { Field } from "@/src/components/ui/Form";
import { Input } from "@/src/components/ui/Input";
import { Textarea } from "@/src/components/ui/Textarea";

/**
 * Inline add-hint form (presentational, holds only its inputs). Emits text + penalty; the page
 * computes the hint `order` and runs the mutation. Hint text is required; penalty is a
 * non-negative integer. Labels are associated with inputs for accessibility.
 */
export function AddHintForm({
  onSubmit,
  isSubmitting,
}: {
  onSubmit: (text: string, penaltyPoints: number) => void;
  isSubmitting: boolean;
}) {
  const [text, setText] = useState("");
  const [penalty, setPenalty] = useState("0");
  const uid = useId();
  const textId = `${uid}-hint-text`;
  const penaltyId = `${uid}-hint-penalty`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const penaltyPoints = Number(penalty);
    if (!text.trim() || isSubmitting || Number.isNaN(penaltyPoints) || penaltyPoints < 0) return;
    onSubmit(text.trim(), penaltyPoints);
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-2 rounded-lg border border-border bg-surface-2 p-3"
    >
      <Field label="Hint text" htmlFor={textId} required>
        <Textarea
          id={textId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          required
          rows={2}
        />
      </Field>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Penalty points" htmlFor={penaltyId}>
          <Input
            id={penaltyId}
            type="number"
            min={0}
            value={penalty}
            onChange={(e) => setPenalty(e.target.value)}
            className="w-32"
          />
        </Field>
        <Button type="submit" loading={isSubmitting} disabled={text.trim().length === 0}>
          {isSubmitting ? "Adding…" : "Add hint"}
        </Button>
      </div>
    </form>
  );
}
