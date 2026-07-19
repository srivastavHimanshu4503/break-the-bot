"use client";

import { useState } from "react";

import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Field, FormMessage } from "@/src/components/ui/Form";
import { Input } from "@/src/components/ui/Input";

/**
 * Create-participant form (presentational, holds only its own inputs). Username is required;
 * display name is optional (backend defaults it to the username). Emits values via `onSubmit`;
 * the page runs the mutation, shows the one-time-password dialog, and resets the form.
 */
export function CreateParticipantForm({
  onSubmit,
  isSubmitting,
  errorMessage,
}: {
  onSubmit: (username: string, displayName: string) => void;
  isSubmitting: boolean;
  errorMessage?: string | null;
}) {
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!username.trim() || isSubmitting) return;
    onSubmit(username.trim(), displayName);
  }

  return (
    <Card className="p-6">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Username" htmlFor="new-username" required>
          <Input
            id="new-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            maxLength={50}
          />
        </Field>

        <Field label="Display name" htmlFor="new-display-name" optional>
          <Input
            id="new-display-name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={100}
          />
        </Field>

        {errorMessage ? <FormMessage>{errorMessage}</FormMessage> : null}

        <Button type="submit" loading={isSubmitting} disabled={username.trim().length === 0}>
          {isSubmitting ? "Creating…" : "Create participant"}
        </Button>
      </form>
    </Card>
  );
}
