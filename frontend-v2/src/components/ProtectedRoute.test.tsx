import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { useAuth, type User } from '@/lib/auth';

import { ProtectedRoute } from './ProtectedRoute';

vi.mock('@/lib/auth', () => ({ useAuth: vi.fn() }));

const mockedUseAuth = vi.mocked(useAuth);

const participant: User = { id: 'p1', username: 'alice', role: 'participant', displayName: 'alice' };
const admin: User = { id: 'a1', username: 'admin', role: 'admin', displayName: 'admin' };

function authState(user: User | null, isLoading = false) {
  mockedUseAuth.mockReturnValue({
    user,
    isLoading,
    login: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    setAuthenticatedUser: vi.fn(),
  });
}

function Secret() {
  return <p>secret page</p>;
}

function renderAt(path: string, adminOnly = false) {
  const location = memoryLocation({ path, record: true });
  render(
    <Router hook={location.hook}>
      <ProtectedRoute component={Secret} adminOnly={adminOnly} />
    </Router>,
  );
  return location;
}

beforeEach(() => {
  mockedUseAuth.mockReset();
});

describe('ProtectedRoute', () => {
  it('shows a placeholder and does not redirect while the session is loading', () => {
    authState(null, true);

    const location = renderAt('/dashboard');

    expect(screen.getByText('AUTH_CHECK...')).toBeInTheDocument();
    expect(screen.queryByText('secret page')).not.toBeInTheDocument();
    expect(location.history).toEqual(['/dashboard']);
  });

  it('redirects signed-out users to /login without rendering the page', async () => {
    authState(null);

    const location = renderAt('/tier/1');

    await waitFor(() => expect(location.history.at(-1)).toBe('/login'));
    expect(screen.queryByText('secret page')).not.toBeInTheDocument();
  });

  it('renders the page for a participant on a participant route', () => {
    authState(participant);

    const location = renderAt('/tier/1');

    expect(screen.getByText('secret page')).toBeInTheDocument();
    expect(location.history).toEqual(['/tier/1']);
  });

  it('sends a participant away from an admin-only route without rendering it', async () => {
    authState(participant);

    const location = renderAt('/admin/users', true);

    await waitFor(() => expect(location.history.at(-1)).toBe('/dashboard'));
    expect(screen.queryByText('secret page')).not.toBeInTheDocument();
  });

  it('renders an admin-only route for an admin', () => {
    authState(admin);

    renderAt('/admin/users', true);

    expect(screen.getByText('secret page')).toBeInTheDocument();
  });

  it('redirects an admin from the participant dashboard to /admin', async () => {
    authState(admin);

    const location = renderAt('/dashboard');

    await waitFor(() => expect(location.history.at(-1)).toBe('/admin'));
  });

  it('lets an admin open other participant routes', () => {
    authState(admin);

    const location = renderAt('/leaderboard');

    expect(screen.getByText('secret page')).toBeInTheDocument();
    expect(location.history).toEqual(['/leaderboard']);
  });
});
