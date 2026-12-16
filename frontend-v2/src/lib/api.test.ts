import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type ApiModule = typeof import('./api');

const BASE = 'http://api.test/api/v1';

/** Replace `fetch` with a mock that answers every call with `status` and `body`. */
function mockFetch(status: number, body: unknown = null) {
  const text = body === null ? '' : JSON.stringify(body);
  const fetchMock = vi.fn(async () => new Response(text, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function lastRequest(fetchMock: ReturnType<typeof mockFetch>) {
  const [url, init] = fetchMock.mock.calls.at(-1) as unknown as [string, RequestInit];
  return { url, init, headers: new Headers(init.headers) };
}

/**
 * The base URL is resolved when the module loads, so each test imports a fresh copy after
 * stubbing the environment. The trailing slash checks that it is stripped.
 */
async function loadApi(): Promise<ApiModule> {
  vi.stubEnv('VITE_API_BASE_URL', `${BASE}/`);
  vi.resetModules();
  return import('./api');
}

let mod: ApiModule;

beforeEach(async () => {
  mod = await loadApi();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('request basics', () => {
  it('calls the configured base URL', async () => {
    const fetchMock = mockFetch(200, { id: 'u1' });

    await mod.api.me();

    expect(lastRequest(fetchMock).url).toBe(`${BASE}/me`);
  });

  it('sends the stored bearer token', async () => {
    mod.setToken('token-123');
    const fetchMock = mockFetch(200, {});

    await mod.api.me();

    expect(lastRequest(fetchMock).headers.get('Authorization')).toBe('Bearer token-123');
  });

  it('sends no Authorization header without a token', async () => {
    const fetchMock = mockFetch(200, {});

    await mod.api.me();

    expect(lastRequest(fetchMock).headers.has('Authorization')).toBe(false);
  });

  it('sends JSON with a JSON content type', async () => {
    const fetchMock = mockFetch(200, { correct: false, already_solved: false, awarded_points: null });

    await mod.api.submitFlag(2, 'BTB{X}');

    const { url, init, headers } = lastRequest(fetchMock);
    expect(url).toBe(`${BASE}/tiers/2/submit`);
    expect(init.method).toBe('POST');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual({ flag: 'BTB{X}' });
  });

  it('returns null for an empty response body', async () => {
    mockFetch(200, null);

    await expect(mod.api.deleteHint('h1')).resolves.toBeNull();
  });
});

describe('errors', () => {
  it('throws ApiError with the backend detail message and status', async () => {
    mockFetch(403, { detail: 'This tier is locked.' });

    const error = await mod.api.tier(2).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(mod.ApiError);
    expect(error).toMatchObject({ message: 'This tier is locked.', status: 403 });
  });

  it('falls back to a generic message when detail is not a string (422 validation)', async () => {
    const body = { detail: [{ loc: ['body', 'flag'], msg: 'Field required' }] };
    mockFetch(422, body);

    const error = await mod.api.submitFlag(1, '').catch((e: unknown) => e);

    expect(error).toMatchObject({
      message: 'Request failed with status 422',
      status: 422,
      details: body,
    });
  });

  it('handles an error with an empty body', async () => {
    mockFetch(503, null);

    await expect(mod.api.leaderboard()).rejects.toMatchObject({
      message: 'Request failed with status 503',
      status: 503,
    });
  });
});

describe('token handling', () => {
  it('login stores the access token and returns the user', async () => {
    const user = { id: 'u1', username: 'alice', display_name: 'alice', role: 'participant' };
    const fetchMock = mockFetch(200, { access_token: 'jwt-abc', token_type: 'bearer', user });

    await expect(mod.api.login('alice', 'pw')).resolves.toEqual(user);

    expect(mod.getToken()).toBe('jwt-abc');
    expect(JSON.parse(lastRequest(fetchMock).init.body as string)).toEqual({
      username: 'alice',
      password: 'pw',
    });
  });

  it('a failed login stores nothing', async () => {
    mockFetch(401, { detail: 'Invalid username or password.' });

    await expect(mod.api.login('alice', 'bad')).rejects.toMatchObject({ status: 401 });
    expect(mod.getToken()).toBeNull();
  });

  it('clearToken removes the token', () => {
    mod.setToken('t');
    mod.clearToken();

    expect(mod.getToken()).toBeNull();
  });
});

describe('endpoint paths', () => {
  it.each([
    ['revealHint', (m: ApiModule) => m.api.revealHint('t1', 'h1'), 'POST', '/tiers/t1/hints/h1/reveal'],
    ['chat', (m: ApiModule) => m.api.chat(3, 'hi'), 'POST', '/tiers/3/chat'],
    ['enterEvent', (m: ApiModule) => m.api.enterEvent(), 'POST', '/event/enter'],
    ['updateDisplayName', (m: ApiModule) => m.api.updateDisplayName('Neo'), 'PATCH', '/me/display-name'],
    ['activateEvent', (m: ApiModule) => m.api.activateEvent('e1'), 'POST', '/admin/events/e1/activate'],
    ['restartEvent', (m: ApiModule) => m.api.restartEvent('e1'), 'POST', '/admin/events/e1/restart'],
    ['deleteEvent', (m: ApiModule) => m.api.deleteEvent('e1'), 'DELETE', '/admin/events/e1'],
    ['eventSummary', (m: ApiModule) => m.api.eventSummary('e1'), 'GET', '/admin/events/e1/summary'],
    ['updateHint', (m: ApiModule) => m.api.updateHint('h1', { text: 'x', penalty_points: 1 }), 'PUT', '/admin/hints/h1'],
    ['adminLeaderboard', (m: ApiModule) => m.api.adminLeaderboard(), 'GET', '/admin/leaderboard'],
  ])('%s calls %s %s', async (_name, call, method, path) => {
    const fetchMock = mockFetch(200, {});

    await call(mod);

    const { url, init } = lastRequest(fetchMock);
    expect(url).toBe(`${BASE}${path}`);
    expect(init.method ?? 'GET').toBe(method);
  });
});
