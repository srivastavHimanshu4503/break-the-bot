import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, api, type PublicExperience } from '@/lib/api';
import { LIVE_REFRESH_INTERVAL_MS } from '@/lib/constants';
import { eventConfig as basePack } from '@/lib/event-config';

import { useEventConfig } from './experience-context';
import { ExperienceProvider } from './ExperienceProvider';
import { EXPERIENCE_STORAGE_KEY } from './live-experience';

function live(title: string, themeId = 'matrix-green'): PublicExperience {
  return { event_name: 'Jungle', story: null, experience: { themeId, story: { title } } };
}

function Probe() {
  const config = useEventConfig();
  return (
    <p>
      title: {config.story.title} | theme: {config.themeId}
    </p>
  );
}

function renderProvider() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ExperienceProvider>
        <Probe />
      </ExperienceProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('ExperienceProvider', () => {
  it("applies the live event's pack and caches it", async () => {
    vi.spyOn(api, 'liveExperience').mockResolvedValue(live('Jungle Run'));

    renderProvider();

    expect(await screen.findByText('title: Jungle Run | theme: matrix-green')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(EXPERIENCE_STORAGE_KEY)!)).toEqual(live('Jungle Run'));
  });

  it('uses the base pack when no event is live', async () => {
    vi.spyOn(api, 'liveExperience').mockRejectedValue(new ApiError('No live event.', 404));

    renderProvider();

    expect(
      await screen.findByText(`title: ${basePack.story.title} | theme: ${basePack.themeId}`),
    ).toBeInTheDocument();
    expect(localStorage.getItem(EXPERIENCE_STORAGE_KEY)).toBe('null');
  });

  it('uses the base pack when the request fails, without caching the failure', async () => {
    vi.spyOn(api, 'liveExperience').mockRejectedValue(new TypeError('Failed to fetch'));

    renderProvider();

    expect(await screen.findByText(`title: ${basePack.story.title} | theme: ${basePack.themeId}`)).toBeInTheDocument();
    expect(localStorage.getItem(EXPERIENCE_STORAGE_KEY)).toBeNull();
  });

  it('renders the cached pack immediately, then refreshes it', async () => {
    localStorage.setItem(EXPERIENCE_STORAGE_KEY, JSON.stringify(live('Cached Run')));
    let resolve!: (value: PublicExperience) => void;
    vi.spyOn(api, 'liveExperience').mockReturnValue(new Promise((r) => { resolve = r; }));

    renderProvider();

    expect(screen.getByText('title: Cached Run | theme: matrix-green')).toBeInTheDocument();
    await act(async () => resolve(live('Fresh Run')));
    expect(await screen.findByText('title: Fresh Run | theme: matrix-green')).toBeInTheDocument();
  });

  it('picks up an admin edit within 15 seconds', async () => {
    const fetchExperience = vi
      .spyOn(api, 'liveExperience')
      .mockResolvedValueOnce(live('Jungle Run'))
      .mockResolvedValue(live('Desert Run', 'nexus-amber'));

    renderProvider();
    await screen.findByText('title: Jungle Run | theme: matrix-green');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(LIVE_REFRESH_INTERVAL_MS);
    });

    expect(fetchExperience).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('title: Desert Run | theme: nexus-amber')).toBeInTheDocument();
  });

  it('shows nothing on a first visit until the pack has loaded', () => {
    vi.spyOn(api, 'liveExperience').mockReturnValue(new Promise(() => {}));

    renderProvider();

    expect(screen.queryByText(/title:/)).not.toBeInTheDocument();
  });
});

describe('useEventConfig outside a provider', () => {
  it('returns the base pack', () => {
    render(<Probe />);

    expect(screen.getByText(`title: ${basePack.story.title} | theme: ${basePack.themeId}`)).toBeInTheDocument();
  });
});
