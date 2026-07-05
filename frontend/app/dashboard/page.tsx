"use client";

/**
 * Participant dashboard.
 *
 * Orchestrates the event + progress queries and the enter mutation, then renders the matching
 * state. All data access is via hooks → services → apiFetch; the "no event" (404) and "not
 * enrolled" (409) cases are mapped to `null` in the services, so this page only decides *which*
 * presentational component to show — it holds no business logic.
 */

import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { EventCard } from "@/src/components/EventCard";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { LogoutButton } from "@/src/components/LogoutButton";
import { ProgressCard } from "@/src/components/ProgressCard";
import { useEnterEvent } from "@/src/hooks/useEnterEvent";
import { useEvent } from "@/src/hooks/useEvent";
import { useProgress } from "@/src/hooks/useProgress";
import { ApiError } from "@/src/lib/apiFetch";

export default function DashboardPage() {
  const event = useEvent();
  const progress = useProgress();
  const enter = useEnterEvent();

  const isLoading = event.isPending || progress.isPending;
  // Services map 404/409 to null, so a query error here is a genuine (5xx-class) failure.
  const hasServerError = event.isError || progress.isError;

  function retry() {
    void event.refetch();
    void progress.refetch();
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <LogoutButton />
      </header>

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
        <ProgressCard
          eventName={event.data.name}
          currentUnlockedTier={progress.data.current_unlocked_tier}
          totalScore={progress.data.total_score}
        />
      ) : (
        <EventCard
          event={event.data}
          onEnter={() => enter.mutate()}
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
    </main>
  );
}
