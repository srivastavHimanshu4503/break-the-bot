import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api, type Progress } from '@/lib/api';
import { eventConfig } from '@/lib/event-config';
import { useAuth, type User } from '@/lib/auth';
import { stubReducedMotion } from '@/test/reduced-motion';

import { ProfilePage } from './ProfilePage';

vi.mock('@/lib/auth', () => ({ useAuth: vi.fn() }));
// The real 3D lanyard needs WebGL; a marker is enough to see which badge is shown.
vi.mock('@/components/Lanyard', () => ({ default: () => <div data-testid="3d-lanyard" /> }));
const badgeInput = vi.hoisted(() => ({ last: null as null | Record<string, unknown> }));
vi.mock('@/components/badge/useBadgeImage', () => ({
  useBadgeImage: (data: Record<string, unknown>) => {
    badgeInput.last = data;
    return { frontUrl: 'blob:front', backUrl: 'blob:back' };
  },
}));

const player: User = { id: 'p1', username: 'alice', role: 'participant', displayName: 'Alice' };

function renderProfile(badges: Progress['badges'] = []) {
  vi.spyOn(api, 'progress').mockResolvedValue({ event_id: 'e1', current_unlocked_tier: 2, total_score: 75, badges });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ProfilePage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({
    user: player, isLoading: false, login: vi.fn(), logout: vi.fn(), refreshUser: vi.fn(), setAuthenticatedUser: vi.fn(),
  });
});

describe('ProfilePage badge', () => {
  it('shows the swinging 3D lanyard when motion is allowed', () => {
    stubReducedMotion(false);
    renderProfile();

    expect(screen.getByTestId('3d-lanyard')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Your badge' })).not.toBeInTheDocument();
  });

  it('shows the badge as a still image when the player reduces motion', () => {
    stubReducedMotion(true);
    renderProfile();

    expect(screen.getByRole('img', { name: 'Your badge' })).toHaveAttribute('src', 'blob:front');
    expect(screen.queryByTestId('3d-lanyard')).not.toBeInTheDocument();
  });
});

describe('ProfilePage achievement badges', () => {
  it("lists the player's badges with the pack's names and descriptions, and counts them on the card", async () => {
    stubReducedMotion(true);
    renderProfile([
      { code: 'first_break', tier_id: 't1', awarded_at: '2026-12-16T10:00:00Z' },
      { code: 'clean_break', tier_id: 't1', awarded_at: '2026-12-16T10:00:00Z' },
    ]);

    const heading = await screen.findByRole('heading', { name: `${eventConfig.ui.profile.badgesHeading} (2)` });
    const list = heading.parentElement!;
    expect(list).toHaveTextContent(eventConfig.ui.badges.first_break.name);
    expect(list).toHaveTextContent(eventConfig.ui.badges.clean_break.description);
    await vi.waitFor(() => expect(badgeInput.last?.footer).toBe('2 BADGES EARNED'));
  });

  it('shows none and the default card footer before any badge', async () => {
    stubReducedMotion(true);
    renderProfile([]);

    expect(await screen.findByRole('heading', { name: `${eventConfig.ui.profile.badgesHeading} (0)` })).toBeInTheDocument();
    expect(badgeInput.last?.footer).toBe('SECURITY CLEARED');
  });
});
