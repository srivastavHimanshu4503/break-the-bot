import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import { useAuth, type User } from '@/lib/auth';
import { stubReducedMotion } from '@/test/reduced-motion';

import { ProfilePage } from './ProfilePage';

vi.mock('@/lib/auth', () => ({ useAuth: vi.fn() }));
// The real 3D lanyard needs WebGL; a marker is enough to see which badge is shown.
vi.mock('@/components/Lanyard', () => ({ default: () => <div data-testid="3d-lanyard" /> }));
vi.mock('@/components/badge/useBadgeImage', () => ({
  useBadgeImage: () => ({ frontUrl: 'blob:front', backUrl: 'blob:back' }),
}));

const player: User = { id: 'p1', username: 'alice', role: 'participant', displayName: 'Alice' };

function renderProfile() {
  vi.spyOn(api, 'progress').mockResolvedValue({ event_id: 'e1', current_unlocked_tier: 2, total_score: 75 } as never);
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
