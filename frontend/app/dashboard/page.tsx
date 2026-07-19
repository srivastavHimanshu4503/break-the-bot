"use client";

/**
 * Participant dashboard.
 *
 * Orchestrates the event + progress + tiers queries and the enter mutation, then renders the
 * matching state. All data access is via hooks → services → apiFetch; the "no event" (404) and
 * "not enrolled" (409) cases are mapped to `null`/`[]` in the services, so this page only
 * decides *which* presentational component to show.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";

import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { EventCard } from "@/src/components/EventCard";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { LogoutButton } from "@/src/components/LogoutButton";
import { PageContainer, PageHeader } from "@/src/components/layout";
import { ProgressCard } from "@/src/components/ProgressCard";
import { SectionHeader } from "@/src/components/SectionHeader";
import { TierGrid } from "@/src/components/TierGrid";
import { useEnterEvent } from "@/src/hooks/useEnterEvent";
import { useEvent } from "@/src/hooks/useEvent";
import { useProgress } from "@/src/hooks/useProgress";
import { useTiers } from "@/src/hooks/useTiers";
import { ApiError } from "@/src/lib/apiFetch";

export default function DashboardPage() {
  const router = useRouter();
  const event = useEvent();
  const progress = useProgress();
  const tiers = useTiers();
  const enter = useEnterEvent();

  // Start Event → optional Mission Briefing (when the event has a story), else straight to the
  // participant's current unlocked tier (1 on a fresh enrol).
  function handleEnter() {
    enter.mutate(undefined, {
      onSuccess: () => {
        const story = event.data?.story;
        if (story && story.trim()) {
          router.push("/briefing");
        } else {
          router.push(`/tier/${progress.data?.current_unlocked_tier ?? 1}`);
        }
      },
    });
  }

  const isLoading = event.isPending || progress.isPending;
  // Services map 404/409 to null, so a query error here is a genuine (5xx-class) failure.
  const hasServerError = event.isError || progress.isError;

  // Display derivations from the gating rule (solving tier N unlocks N+1): a listed tier is
  // solved when its order is below the current unlocked tier; the frontier tier (order ===
  // current unlocked) being present means more tiers may be gated ahead.
  const currentUnlocked = progress.data?.current_unlocked_tier ?? 0;
  const tierItems = (tiers.data ?? []).map((tier) => ({
    tier,
    solved: tier.order < currentUnlocked,
  }));
  const showLocked = (tiers.data ?? []).some((tier) => tier.order === currentUnlocked);

  function retry() {
    void event.refetch();
    void progress.refetch();
  }

  return (
    <PageContainer size="sm">
      <PageHeader
        title="Dashboard"
        actions={
          <>
            <Link
              href="/leaderboard"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Leaderboard
            </Link>
            <Link
              href="/profile"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Profile
            </Link>
            <LogoutButton />
          </>
        }
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : hasServerError ? (
        <ErrorState message="We couldn't load your dashboard." onRetry={retry} />
      ) : !event.data ? (
        <EmptyState
          title="No live event"
          message="There's no competition running right now. Check back soon."
        />
      ) : progress.data ? (
        <div className="space-y-8">
          <ProgressCard
            eventName={event.data.name}
            currentUnlockedTier={progress.data.current_unlocked_tier}
            totalScore={progress.data.total_score}
          />

          <section>
            <SectionHeader title="Tiers" subtitle="Open a tier to read its objective and hints." />
            {tiers.isPending ? (
              <LoadingSkeleton />
            ) : tiers.isError ? (
              <ErrorState
                message="We couldn't load your tiers."
                onRetry={() => void tiers.refetch()}
              />
            ) : tierItems.length === 0 ? (
              <EmptyState title="No tiers yet" message="Your unlocked tiers will appear here." />
            ) : (
              <TierGrid items={tierItems} showLocked={showLocked} />
            )}
          </section>
        </div>
      ) : (
        <EventCard
          event={event.data}
          onEnter={handleEnter}
          isEntering={enter.isPending}
          errorMessage={
            enter.isError
              ? enter.error instanceof ApiError
                ? enter.error.message
                : "Could not enter the competition."
              : null
          }
        />
      )}
    </PageContainer>
  );
}
