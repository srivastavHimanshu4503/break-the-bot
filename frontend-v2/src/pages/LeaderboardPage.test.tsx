import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { api, type Leaderboard } from '@/lib/api';
import { LIVE_REFRESH_INTERVAL_MS } from '@/lib/constants';

import { LeaderboardPage } from './LeaderboardPage';

function board(score: number): Leaderboard {
  return {
    event: { id: 'e1', name: 'Live event' },
    entries: [{ rank: 1, user_id: 'u1', display_name: 'Neo', total_score: score, is_me: true }],
    me: { rank: 1, total_score: score },
  };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Router hook={memoryLocation({ path: '/leaderboard' }).hook}>
        <LeaderboardPage />
      </Router>
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('LeaderboardPage', () => {
  it('refreshes the standings every 15 seconds', async () => {
    const fetchBoard = vi
      .spyOn(api, 'leaderboard')
      .mockResolvedValueOnce(board(100))
      .mockResolvedValue(board(250));

    renderPage();
    expect((await screen.findAllByText('Neo')).length).toBeGreaterThan(0);
    expect(fetchBoard).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(LIVE_REFRESH_INTERVAL_MS);
    });

    expect(fetchBoard).toHaveBeenCalledTimes(2);
    expect((await screen.findAllByText(/250/)).length).toBeGreaterThan(0);
  });

  it('does not refetch before the interval elapses', async () => {
    const fetchBoard = vi.spyOn(api, 'leaderboard').mockResolvedValue(board(100));

    renderPage();
    await screen.findAllByText('Neo');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(LIVE_REFRESH_INTERVAL_MS - 1_000);
    });

    expect(fetchBoard).toHaveBeenCalledTimes(1);
  });

  it('uses a 15 second interval', () => {
    expect(LIVE_REFRESH_INTERVAL_MS).toBe(15_000);
  });
});
