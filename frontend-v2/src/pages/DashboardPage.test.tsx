import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { api, type EventInfo, type Leaderboard } from '@/lib/api';
import { LIVE_REFRESH_INTERVAL_MS } from '@/lib/constants';
import { eventConfig } from '@/lib/event-config';

import { DashboardPage } from './DashboardPage';

function liveEvent(story: string | null): EventInfo {
  return { id: 'e1', name: 'Live event', status: 'live', starts_at: null, ends_at: null, story };
}

const emptyBoard: Leaderboard = { event: { id: 'e1', name: 'Live event' }, entries: [], me: null };

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Router hook={memoryLocation({ path: '/dashboard' }).hook}>
        <DashboardPage />
      </Router>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.spyOn(api, 'progress').mockRejectedValue(new Error('not entered'));
  vi.spyOn(api, 'tiers').mockResolvedValue([]);
  vi.spyOn(api, 'leaderboard').mockResolvedValue(emptyBoard);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('DashboardPage briefing', () => {
  it("shows the admin's event story when one is set", async () => {
    vi.spyOn(api, 'event').mockResolvedValue(liveEvent('Stop the rogue AI.'));

    renderPage();

    expect(await screen.findByText('Stop the rogue AI.')).toBeInTheDocument();
  });

  it("falls back to the experience pack's description when the event has no story", async () => {
    vi.spyOn(api, 'event').mockResolvedValue(liveEvent(null));

    renderPage();

    await screen.findByRole('heading', { name: 'Live event' });
    const description = eventConfig.story.description;
    const shown = description.length > 140 ? `${description.slice(0, 140)}...` : description;
    expect(screen.getByText(shown, { exact: false })).toBeInTheDocument();
  });

  it('treats a blank story as unset', async () => {
    vi.spyOn(api, 'event').mockResolvedValue(liveEvent('   '));

    renderPage();

    await screen.findByRole('heading', { name: 'Live event' });
    expect(screen.getByText(eventConfig.story.description.slice(0, 40), { exact: false })).toBeInTheDocument();
  });

  it('picks up a story the admin edits during the event within 15 seconds', async () => {
    const fetchEvent = vi
      .spyOn(api, 'event')
      .mockResolvedValueOnce(liveEvent('Original briefing.'))
      .mockResolvedValue(liveEvent('Updated briefing.'));

    renderPage();
    expect(await screen.findByText('Original briefing.')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(LIVE_REFRESH_INTERVAL_MS);
    });

    expect(fetchEvent).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('Updated briefing.')).toBeInTheDocument();
  });
});
