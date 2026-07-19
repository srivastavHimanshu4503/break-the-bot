"use client";

import { useState } from "react";

import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { FormMessage } from "@/src/components/ui/Form";
import { Input } from "@/src/components/ui/Input";

/**
 * Edit-display-name form (presentational + local input). Emits the trimmed value via `onSubmit`;
 * the page runs the mutation and shows the success toast. Disabled while saving.
 */
export function DisplayNameForm({
  initialValue,
  onSubmit,
  isSaving,
  errorMessage,
}: {
  initialValue: string;
  onSubmit: (displayName: string) => void;
  isSaving: boolean;
  errorMessage?: string | null;
}) {
  const [value, setValue] = useState(initialValue);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || isSaving) return;
    onSubmit(trimmed);
  }

  const unchanged = value.trim() === initialValue;

  return (
    <Card className="p-6">
      <form onSubmit={submit}>
        <label htmlFor="display_name" className="text-sm font-medium text-foreground">
          Display name
        </label>
        <div className="mt-2 flex gap-2">
          <Input
            id="display_name"
            name="display_name"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={isSaving}
            maxLength={100}
            className="flex-1"
          />
          <Button
            type="submit"
            loading={isSaving}
            disabled={unchanged || value.trim().length === 0}
          >
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </div>
        {errorMessage ? (
          <div className="mt-2">
            <FormMessage>{errorMessage}</FormMessage>
          </div>
        ) : null}
      </form>
    </Card>
  );
}
