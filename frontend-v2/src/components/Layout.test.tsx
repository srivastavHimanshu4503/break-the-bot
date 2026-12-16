import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { useAuth, type User } from '@/lib/auth';

import { Layout } from './Layout';

vi.mock('@/lib/auth', () => ({ useAuth: vi.fn() }));

const participant: User = { id: 'p1', username: 'alice', role: 'participant', displayName: 'alice' };

function renderLayout() {
  const location = memoryLocation({ path: '/dashboard' });
  render(
    <Router hook={location.hook}>
      <Layout>
        <p>page body</p>
      </Layout>
    </Router>,
  );
}

describe('Layout', () => {
  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue({
      user: participant,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setAuthenticatedUser: vi.fn(),
    });
  });

  it('Escape closes the mobile menu', async () => {
    renderLayout();
    const closedCount = screen.queryAllByRole('navigation').length;

    await userEvent.click(screen.getByRole('button', { name: 'Toggle menu' }));
    expect(screen.getAllByRole('navigation')).toHaveLength(closedCount + 1);

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryAllByRole('navigation')).toHaveLength(closedCount));
  });

  it('Escape closes the user dropdown', async () => {
    renderLayout();

    await userEvent.click(screen.getByRole('button', { name: /alice/ }));
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument());
  });
});
