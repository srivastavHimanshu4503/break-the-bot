"use client";

/**
 * Profile page: shows username / display name / role / status, and lets the participant edit
 * their display name. On success the profile query refreshes and a toast is shown.
 */

import Link from "next/link";

import { DisplayNameForm } from "@/src/components/DisplayNameForm";
import { ErrorState } from "@/src/components/ErrorState";
import { LoadingOverlay } from "@/src/components/LoadingOverlay";
import { LogoutButton } from "@/src/components/LogoutButton";
import { ProfileCard } from "@/src/components/ProfileCard";
import { SectionHeader } from "@/src/components/SectionHeader";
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
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Profile</h1>
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="text-sm text-slate-400 hover:underline">
            ← Dashboard
          </Link>
          <LogoutButton />
        </div>
      </header>

      {profile.isPending ? (
        <LoadingOverlay label="Loading profile…" />
      ) : profile.isError || !profile.data ? (
        <ErrorState message="We couldn't load your profile." onRetry={() => void profile.refetch()} />
      ) : (
        <div className="space-y-6">
          <ProfileCard profile={profile.data} />
          <section>
            <SectionHeader title="Edit display name" />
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
          </section>
        </div>
      )}
    </main>
  );
}
