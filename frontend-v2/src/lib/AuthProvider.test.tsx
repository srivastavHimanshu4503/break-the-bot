import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { getToken, setToken } from './api';
import { useAuth } from './auth';
import { AuthProvider } from './AuthProvider';

const profile = {
  id: 'u1',
  username: 'alice',
  display_name: 'Alice',
  role: 'participant',
  status: 'active',
};

type Route = { status: number; body?: unknown };

/** Answer fetches by path suffix, e.g. { '/me': { status: 200, body: profile } }. */
function mockBackend(routes: Record<string, Route>) {
  const fetchMock = vi.fn(async (url: string) => {
    const match = Object.keys(routes).find((path) => url.endsWith(path));
    if (!match) throw new Error(`unexpected request to ${url}`);
    const { status, body } = routes[match];
    return new Response(body === undefined ? '' : JSON.stringify(body), { status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

describe('AuthProvider session restore', () => {
  it('without a stored token, finishes loading signed out and makes no request', async () => {
    const fetchMock = mockBackend({});

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.user).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('with a valid token, loads the profile and normalizes it', async () => {
    setToken('good-token');
    mockBackend({ '/me': { status: 200, body: profile } });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.user).toEqual({
      id: 'u1',
      username: 'alice',
      role: 'participant',
      displayName: 'Alice',
      status: 'active',
    });
  });

  it('with a rejected token, clears it and stays signed out', async () => {
    setToken('expired-token');
    mockBackend({ '/me': { status: 401, body: { detail: 'Invalid or expired token.' } } });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.user).toBeNull();
    expect(getToken()).toBeNull();
  });
});

describe('login and logout', () => {
  it('login stores the token and sets the user from /me', async () => {
    mockBackend({
      '/auth/login': {
        status: 200,
        body: { access_token: 'new-token', token_type: 'bearer', user: { ...profile, status: undefined } },
      },
      '/me': { status: 200, body: { ...profile, display_name: 'Alice From Me' } },
    });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let returned;
    await act(async () => {
      returned = await result.current.login('alice', 'pw');
    });

    expect(getToken()).toBe('new-token');
    expect(result.current.user?.displayName).toBe('Alice From Me');
    expect(returned).toEqual(result.current.user);
  });

  it('login falls back to the login response when /me fails', async () => {
    mockBackend({
      '/auth/login': {
        status: 200,
        body: { access_token: 'new-token', token_type: 'bearer', user: profile },
      },
      '/me': { status: 503 },
    });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.login('alice', 'pw');
    });

    expect(result.current.user).toMatchObject({ username: 'alice', status: 'active' });
  });

  it('a failed login rejects and leaves the user signed out', async () => {
    mockBackend({ '/auth/login': { status: 401, body: { detail: 'Invalid username or password.' } } });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(result.current.login('alice', 'bad')).rejects.toMatchObject({ status: 401 });
    });

    expect(result.current.user).toBeNull();
    expect(getToken()).toBeNull();
  });

  it('logout clears the user and the token', async () => {
    setToken('good-token');
    mockBackend({ '/me': { status: 200, body: profile } });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.user).not.toBeNull());

    act(() => result.current.logout());

    expect(result.current.user).toBeNull();
    expect(getToken()).toBeNull();
  });

  it('refreshUser reloads the profile', async () => {
    setToken('good-token');
    const fetchMock = mockBackend({ '/me': { status: 200, body: profile } });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.user).not.toBeNull());
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ...profile, display_name: 'Renamed' }), { status: 200 }),
    );

    await act(async () => {
      await result.current.refreshUser();
    });

    expect(result.current.user?.displayName).toBe('Renamed');
  });
});

describe('useAuth', () => {
  it('throws outside an AuthProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    function Orphan() {
      useAuth();
      return null;
    }

    expect(() => render(<Orphan />)).toThrow('useAuth must be used within an AuthProvider');
  });

  it('exposes the provider value to children', async () => {
    function Name() {
      const { user, isLoading } = useAuth();
      return <span>{isLoading ? 'loading' : user?.displayName ?? 'nobody'}</span>;
    }
    setToken('good-token');
    mockBackend({ '/me': { status: 200, body: profile } });

    render(<AuthProvider><Name /></AuthProvider>);

    expect(await screen.findByText('Alice')).toBeInTheDocument();
  });
});
