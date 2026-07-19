"use client";

/**
 * Profile page: shows username / display name / role / status, and lets the participant edit
 * their display name. On success the profile query refreshes and a toast is shown.
 */

import Link from "next/link";

import { DisplayNameForm } from "@/src/components/DisplayNameForm";
import { ErrorState } from "@/src/components/ErrorState";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { LogoutButton } from "@/src/components/LogoutButton";
import { PageContainer, PageHeader, PageSection } from "@/src/components/layout";
import { ProfileCard } from "@/src/components/ProfileCard";
import { useToast } from "@/src/components/ToastProvider";
import { useProfile } from "@/src/hooks/useProfile";
import { useUpdateDisplayName } from "@/src/hooks/useUpdateDisplayName";
import { ApiError } from "@/src/lib/apiFetch";

export default function ProfilePage() {
  const profile = useProfile();
  const update = useUpdateDisplayName();
  const { showToast } = useToast();

  function handleSave(displayName: string) {
    update.mutate(displayName, {
      onSuccess: () => showToast("Display name updated."),
    });
  }

  return (
    <PageContainer size="sm">
      <PageHeader
        title="Profile"
        actions={
          <>
            <Link
              href="/dashboard"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              ← Dashboard
            </Link>
            <LogoutButton />
          </>
        }
      />

      {profile.isPending ? (
        <LoadingSkeleton />
      ) : profile.isError || !profile.data ? (
        <ErrorState message="We couldn't load your profile." onRetry={() => void profile.refetch()} />
      ) : (
        <div className="space-y-8">
          <ProfileCard profile={profile.data} />
          <PageSection title="Edit display name">
            <DisplayNameForm
              initialValue={profile.data.display_name}
              onSubmit={handleSave}
              isSaving={update.isPending}
              errorMessage={
                update.isError
                  ? update.error instanceof ApiError
                    ? update.error.message
                    : "Could not update your display name."
                  : null
              }
            />
          </PageSection>
        </div>
      )}
    </PageContainer>
  );
}
