"use client";

/**
 * Admin user management (existing APIs only): list participants and create a participant.
 * On a successful create, the one-time-password dialog appears once; closing it discards the
 * password (the list has already refreshed via query invalidation). Orchestration only —
 * data access is via hooks → services.
 */

import dynamic from "next/dynamic";
import { useState } from "react";

import { CreateParticipantForm } from "@/src/components/admin/CreateParticipantForm";
import { UserTable } from "@/src/components/admin/UserTable";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { PageHeader } from "@/src/components/layout";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { ActionBar } from "@/src/components/ui/ActionBar";
import { Button } from "@/src/components/ui/Button";
import { useToast } from "@/src/components/ToastProvider";
import { useAdminUsers } from "@/src/hooks/useAdminUsers";
import { useCreateParticipant } from "@/src/hooks/useCreateParticipant";
import { apiErrorMessage } from "@/src/lib/apiFetch";
import type { CreatedParticipant } from "@/src/types/api";

// Interaction-only modal (shown only after a successful create) — deferred from the initial
// /admin/users chunk until it's first needed.
const OneTimePasswordDialog = dynamic(
  () =>
    import("@/src/components/admin/OneTimePasswordDialog").then((m) => m.OneTimePasswordDialog),
  { ssr: false },
);

export default function AdminUsersPage() {
  const users = useAdminUsers();
  const create = useCreateParticipant();
  const { showToast } = useToast();
  const [created, setCreated] = useState<CreatedParticipant | null>(null);
  const [formKey, setFormKey] = useState(0); // bump to reset the form after a successful create
  const [showCreate, setShowCreate] = useState(false);

  function handleCreate(username: string, displayName: string) {
    create.mutate(
      { username, displayName: displayName || undefined },
      {
        onSuccess: (result) => {
          setCreated(result);
          setFormKey((k) => k + 1);
          showToast("Participant created.");
        },
      },
    );
  }

  // Backend returns friendly 409 details (username / display-name taken) — surface them as-is.
  const createError = create.isError
    ? apiErrorMessage(create.error, "Could not create the participant. Please try again.")
    : null;

  const count = users.data?.length ?? 0;

  return (
    <>
      <PageHeader title="Users" description="Create and manage participant accounts." />

      <div className="space-y-6">
        <ActionBar
          title="Participants"
          description={users.data ? `${count} total` : undefined}
          actions={
            <Button onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Close" : "Create participant"}
            </Button>
          }
        />

        {showCreate ? (
          <CreateParticipantForm
            key={formKey}
            onSubmit={handleCreate}
            isSubmitting={create.isPending}
            errorMessage={createError}
          />
        ) : null}

        {users.isPending ? (
          <LoadingSkeleton />
        ) : users.isError ? (
          <ErrorState message="We couldn't load participants." onRetry={() => void users.refetch()} />
        ) : count === 0 ? (
          <EmptyState
            title="No participants yet"
            message="Create a participant to get started."
            action={<Button onClick={() => setShowCreate(true)}>Create participant</Button>}
          />
        ) : (
          <UserTable users={users.data} />
        )}
      </div>

      {created ? (
        <OneTimePasswordDialog
          username={created.user.username}
          password={created.one_time_password}
          onClose={() => setCreated(null)}
        />
      ) : null}
    </>
  );
}
