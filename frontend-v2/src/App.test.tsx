/**
 * Regression test: a client-side navigation mounts the destination page exactly once.
 *
 * Bug (found by the E2E suite): Layout's page transition (`AnimatePresence mode="wait"`,
 * keyed by location) kept the exiting wrapper on screen while its `<Switch>` read the *new*
 * location, so the new page rendered inside the fading-out wrapper and then mounted again in
 * a fresh one. Anything typed before the second mount was lost, and data was fetched twice.
 *
 * Pages are replaced with tiny components that count their mounts, so this exercises the
 * real Router and Layout without loading the heavy pages (three.js, prologue art).
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import { MotionGlobalConfig } from 'framer-motion';
import { useEffect } from 'react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Router as WouterRouter } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { useAuth, type User } from '@/lib/auth';

const mounts = vi.hoisted(() => ({ dashboard: 0, leaderboard: 0, tier: 0 }));

function counting(name: keyof typeof mounts, label: string) {
  return function CountingPage() {
    useEffect(() => {
      mounts[name] += 1;
    }, []);
    return <h1>{label}</h1>;
  };
}

vi.mock('@/lib/auth', () => ({ useAuth: vi.fn() }));
vi.mock('@/lib/AuthProvider', () => ({ AuthProvider: ({ children }: { children: unknown }) => children }));
vi.mock('@/pages/DashboardPage', () => ({ DashboardPage: counting('dashboard', 'dashboard page') }));
vi.mock('@/pages/LeaderboardPage', () => ({ LeaderboardPage: counting('leaderboard', 'leaderboard page') }));
vi.mock('@/pages/TierPage', () => ({ TierPage: counting('tier', 'tier page') }));
vi.mock('@/pages/EventProloguePage', () => ({ EventProloguePage: () => null }));
vi.mock('@/pages/ProfilePage', () => ({ ProfilePage: () => null }));
vi.mock('@/pages/LoginPage', () => ({ LoginPage: () => null }));
vi.mock('@/pages/BuriedPage', () => ({ BuriedPage: () => null }));
vi.mock('@/pages/admin/AdminDashboardPage', () => ({ AdminDashboardPage: () => null }));
vi.mock('@/pages/admin/AdminUsersPage', () => ({ AdminUsersPage: () => null }));
vi.mock('@/pages/admin/AdminEventsPage', () => ({ AdminEventsPage: () => null }));
vi.mock('@/pages/admin/AdminTiersPage', () => ({ AdminTiersPage: () => null }));
vi.mock('@/pages/admin/AdminHintsPage', () => ({ AdminHintsPage: () => null }));
vi.mock('@/pages/admin/AdminConversationsPage', () => ({ AdminConversationsPage: () => null }));

const { Router } = await import('./App');

const participant: User = { id: 'p1', username: 'alice', role: 'participant', displayName: 'alice' };

beforeAll(() => {
  // Animations finish instantly, so exit/enter complete without real timers.
  MotionGlobalConfig.skipAnimations = true;
});

afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

beforeEach(() => {
  mounts.dashboard = 0;
  mounts.leaderboard = 0;
  mounts.tier = 0;
  vi.mocked(useAuth).mockReturnValue({
    user: participant,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    setAuthenticatedUser: vi.fn(),
  });
});

function renderAt(path: string) {
  const location = memoryLocation({ path, record: true });
  render(
    <WouterRouter hook={location.hook}>
      <Router />
    </WouterRouter>,
  );
  return location;
}

describe('client-side navigation', () => {
  it('mounts the destination page once and removes the previous page', async () => {
    const location = renderAt('/dashboard');
    expect(await screen.findByText('dashboard page')).toBeInTheDocument();

    act(() => location.navigate('/tier/1'));

    expect(await screen.findByText('tier page')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('dashboard page')).not.toBeInTheDocument());
    // Let any pending exit/enter transition settle before counting.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(mounts.tier).toBe(1);
    expect(screen.getAllByText('tier page')).toHaveLength(1);
  });

  it('the exiting page keeps showing its own content, never the next page', async () => {
    const location = renderAt('/dashboard');
    await screen.findByText('dashboard page');

    act(() => location.navigate('/leaderboard'));

    // At no point may the destination page appear twice.
    await screen.findByText('leaderboard page');
    expect(screen.getAllByText('leaderboard page')).toHaveLength(1);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(mounts.leaderboard).toBe(1);
    expect(mounts.dashboard).toBe(1);
  });
});
