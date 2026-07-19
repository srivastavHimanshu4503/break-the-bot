"use client";

import { useId, useState } from "react";

import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { FormMessage } from "@/src/components/ui/Form";
import { Input } from "@/src/components/ui/Input";

/**
 * Deterministic flag submission (ADR-0011). Presentational only: holds the input value and
 * emits the trimmed flag; the page runs the mutation and passes back a feedback line
 * (success/error). Intentionally simple — a single input and a submit button, added beneath the
 * chat without changing the existing chat experience.
 */
export function SubmitFlagForm({
  onSubmit,
  isSubmitting,
  feedback,
}: {
  onSubmit: (flag: string) => void;
  isSubmitting: boolean;
  feedback?: { tone: "success" | "error"; text: string } | null;
}) {
  const [value, setValue] = useState("");
  const uid = useId();
  const inputId = `${uid}-flag`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const flag = value.trim();
    if (!flag || isSubmitting) return;
    onSubmit(flag);
  }

  return (
    <Card className="p-5">
      <form onSubmit={submit} className="space-y-2">
        <label htmlFor={inputId} className="text-sm font-medium text-foreground">
          Flag
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id={inputId}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="BTB{...}"
            autoComplete="off"
            className="min-w-0 flex-1 font-mono"
          />
          <Button type="submit" loading={isSubmitting} disabled={value.trim().length === 0}>
            {isSubmitting ? "Submitting…" : "Submit"}
          </Button>
        </div>
        {feedback ? <FormMessage tone={feedback.tone}>{feedback.text}</FormMessage> : null}
      </form>
    </Card>
  );
}
