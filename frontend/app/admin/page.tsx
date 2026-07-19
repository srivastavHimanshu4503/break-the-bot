"use client";

/**
 * Admin console overview. Presents an at-a-glance operational summary — key metrics (StatGrid),
 * a live leaderboard preview, and quick actions — composed entirely from the design-system
 * primitives. All figures are derived from data the admin already has access to (participants,
 * events, live leaderboard); nothing is fabricated. Users/Events management live on their own
 * pages (see AdminNav) and remain the single source of truth for lifecycle actions.
 */

import { useRouter } from "next/navigation";
import { CalendarDays, Trophy, Users as UsersIcon, Gauge } from "lucide-react";

import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { LeaderboardTable } from "@/src/components/LeaderboardTable";
import { PageHeader, PageSection } from "@/src/components/layout";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/src/components/ui/Card";
import { StatCard } from "@/src/components/ui/StatCard";
import { StatGrid } from "@/src/components/ui/StatGrid";
import { StatusBadge } from "@/src/components/ui/StatusBadge";
import { useAdminEvents } from "@/src/hooks/useAdminEvents";
import { useAdminLeaderboard } from "@/src/hooks/useAdminLeaderboard";
import { useAdminUsers } from "@/src/hooks/useAdminUsers";

export default function AdminOverviewPage() {
  const router = useRouter();
  const leaderboard = useAdminLeaderboard();
  const users = useAdminUsers();
  const events = useAdminEvents();

  const liveEvent = (events.data ?? []).find((e) => e.status === "live") ?? null;
  const entries = leaderboard.data?.entries ?? [];
  const averageScore =
    entries.length > 0
      ? Math.round(entries.reduce((sum, e) => sum + e.total_score, 0) / entries.length)
      : 0;

  const metricsPending = users.isPending || events.isPending || leaderboard.isPending;

  return (
    <>
      <PageHeader
        title="Admin console"
        description="Monitor the competition and manage users and events."
      />

      <div className="space-y-8">
        {metricsPending ? (
          <LoadingSkeleton />
        ) : (
          <StatGrid>
            <StatCard
              title="Participants"
              value={users.data?.length ?? 0}
              description="Total participant accounts"
              icon={<UsersIcon className="h-4 w-4" />}
            />
            <StatCard
              title="Active event"
              value={liveEvent ? liveEvent.name : "None"}
              badge={liveEvent ? <StatusBadge status="live" /> : undefined}
              description={liveEvent ? "Currently live" : "No event is live"}
              icon={<CalendarDays className="h-4 w-4" />}
            />
            <StatCard
              title="Ranked players"
              value={entries.length}
              description="On the live leaderboard"
              icon={<Trophy className="h-4 w-4" />}
            />
            <StatCard
              title="Average score"
              value={averageScore}
              description="Across ranked players"
              icon={<Gauge className="h-4 w-4" />}
            />
          </StatGrid>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <PageSection title="Leaderboard" className="lg:col-span-2">
            {leaderboard.isPending ? (
              <LoadingSkeleton />
            ) : leaderboard.isError ? (
              <ErrorState
                message="We couldn't load the leaderboard."
                onRetry={() => void leaderboard.refetch()}
              />
            ) : !leaderboard.data ? (
              <EmptyState
                title="No live event"
                message="Activate an event to see its leaderboard here."
              />
            ) : entries.length === 0 ? (
              <EmptyState
                title="No participants yet"
                message="Standings appear once participants join the event."
              />
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">{leaderboard.data.event.name}</p>
                <LeaderboardTable entries={entries} />
              </div>
            )}
          </PageSection>

          <PageSection title="Quick actions">
            <Card>
              <CardHeader>
                <CardTitle>Manage</CardTitle>
                <CardDescription>Jump to the management consoles.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <Button variant="outline" onClick={() => router.push("/admin/events")}>
                  Manage events
                </Button>
                <Button variant="outline" onClick={() => router.push("/admin/users")}>
                  Manage users
                </Button>
              </CardContent>
            </Card>
          </PageSection>
        </div>
      </div>
    </>
  );
}
