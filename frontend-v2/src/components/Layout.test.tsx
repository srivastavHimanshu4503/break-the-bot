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

    await userEvent.click(screen.getByRole('button', { name: 'Toggle menu' }));
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument());
  });

  it('keeps Tab inside the open mobile menu and returns focus to the toggle', async () => {
    renderLayout();
    const toggle = screen.getByRole('button', { name: 'Toggle menu' });

    await userEvent.click(toggle);
    const menu = screen.getByRole('dialog', { name: 'Menu' });
    expect(menu).toContainElement(document.activeElement as HTMLElement);
    for (let i = 0; i < 10; i += 1) {
      await userEvent.tab();
      expect(menu).toContainElement(document.activeElement as HTMLElement);
    }

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(toggle).toHaveFocus());
  });

  it('Escape closes the user dropdown', async () => {
    renderLayout();

    await userEvent.click(screen.getByRole('button', { name: /alice/ }));
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument());
  });
});
