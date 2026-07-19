"use client";

/**
 * Participant dashboard — the mission console.
 *
 * Orchestrates the event + progress + tiers (+ leaderboard preview) queries and the enter
 * mutation, then renders the matching state. All data access is via hooks → services → apiFetch;
 * the "no event" (404) and "not enrolled" (409) cases are mapped to `null`/`[]` in the services,
 * so this page only decides *which* presentational component to show. Presentation only — no
 * data-flow or business-logic changes.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Layers, Star, Target, Trophy } from "lucide-react";

import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { EventCard } from "@/src/components/EventCard";
import { LeaderboardTable } from "@/src/components/LeaderboardTable";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { LogoutButton } from "@/src/components/LogoutButton";
import { PageContainer, PageHeader, PageSection } from "@/src/components/layout";
import { TierGrid } from "@/src/components/TierGrid";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { StatCard } from "@/src/components/ui/StatCard";
import { StatGrid } from "@/src/components/ui/StatGrid";
import { useEnterEvent } from "@/src/hooks/useEnterEvent";
import { useEvent } from "@/src/hooks/useEvent";
import { useLeaderboard } from "@/src/hooks/useLeaderboard";
import { useProgress } from "@/src/hooks/useProgress";
import { useTiers } from "@/src/hooks/useTiers";
import { ApiError } from "@/src/lib/apiFetch";

export default function DashboardPage() {
  const router = useRouter();
  const event = useEvent();
  const progress = useProgress();
  const tiers = useTiers();
  const leaderboard = useLeaderboard();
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
  const allTiers = tiers.data ?? [];
  const tierItems = allTiers.map((tier) => ({ tier, solved: tier.order < currentUnlocked }));
  const showLocked = allTiers.some((tier) => tier.order === currentUnlocked);
  // The current objective is the frontier (unlocked, not-yet-solved) tier.
  const currentObjective = allTiers.find((tier) => tier.order === currentUnlocked) ?? null;
  const leaderboardEntries = leaderboard.data?.entries ?? [];

  function retry() {
    void event.refetch();
    void progress.refetch();
  }

  const nav = (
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
  );

  return (
    <PageContainer size="lg">
      <PageHeader
        title="Mission control"
        description={event.data?.name}
        actions={nav}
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
          <StatGrid>
            <StatCard
              title="Current tier"
              value={progress.data.current_unlocked_tier}
              icon={<Layers className="h-4 w-4" />}
            />
            <StatCard
              title="Points"
              value={progress.data.total_score}
              icon={<Star className="h-4 w-4" />}
            />
            <StatCard
              title="Rank"
              value={leaderboard.data?.me ? `#${leaderboard.data.me.rank}` : "—"}
              description="On the leaderboard"
              icon={<Trophy className="h-4 w-4" />}
            />
            <StatCard
              title="Tiers unlocked"
              value={allTiers.length}
              icon={<Target className="h-4 w-4" />}
            />
          </StatGrid>

          {currentObjective ? (
            <Card className="p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-subtle-foreground">
                Current objective · Tier {currentObjective.order}
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                {currentObjective.objective.title}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {currentObjective.objective.description}
              </p>
              <Button
                className="mt-5 h-11 px-6 text-base"
                onClick={() => router.push(`/tier/${currentObjective.order}`)}
              >
                Continue mission
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Card>
          ) : (
            <Card className="p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-subtle-foreground">
                Mission status
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                All unlocked tiers cleared
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                You&apos;re at the frontier — check the leaderboard to see where you stand.
              </p>
              <Button
                variant="outline"
                className="mt-5"
                onClick={() => router.push("/leaderboard")}
              >
                View leaderboard
              </Button>
            </Card>
          )}

          <PageSection title="Tiers" description="Open a tier to read its objective and hints.">
            {tiers.isPending ? (
              <LoadingSkeleton />
            ) : tiers.isError ? (
              <ErrorState message="We couldn't load your tiers." onRetry={() => void tiers.refetch()} />
            ) : tierItems.length === 0 ? (
              <EmptyState title="No tiers yet" message="Your unlocked tiers will appear here." />
            ) : (
              <TierGrid items={tierItems} showLocked={showLocked} />
            )}
          </PageSection>

          {leaderboardEntries.length > 0 ? (
            <PageSection
              title="Leaderboard"
              actions={
                <Link
                  href="/leaderboard"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  View all →
                </Link>
              }
            >
              <LeaderboardTable entries={leaderboardEntries.slice(0, 5)} />
            </PageSection>
          ) : null}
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
