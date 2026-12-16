/**
 * Backend API helpers for arranging test state quickly. Journeys under test are driven
 * through the browser; these helpers only set up preconditions and verify results.
 */
import { expect, request, type APIRequestContext } from '@playwright/test';

import { ADMIN_PASSWORD, ADMIN_USERNAME, API_URL } from './env';

export type Tier = { id: string; order: number; flag: string; name: string };
export type Hint = { id: string; order: number; text: string; penalty_points: number };

export class Backend {
  private constructor(private readonly http: APIRequestContext) {}

  static async asAdmin(): Promise<Backend> {
    const anonymous = await request.newContext();
    const response = await anonymous.post(`${API_URL}/auth/login`, {
      data: { username: ADMIN_USERNAME, password: ADMIN_PASSWORD },
    });
    expect(response.status(), await response.text()).toBe(200);
    const { access_token } = await response.json();
    await anonymous.dispose();
    return new Backend(
      await request.newContext({ extraHTTPHeaders: { Authorization: `Bearer ${access_token}` } }),
    );
  }

  async dispose(): Promise<void> {
    await this.http.dispose();
  }

  private async call<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, data?: unknown): Promise<T> {
    const response = await this.http.fetch(`${API_URL}${path}`, { method, data });
    expect(response.ok(), `${method} ${path} -> ${response.status()} ${await response.text()}`).toBe(true);
    const text = await response.text();
    return (text ? JSON.parse(text) : null) as T;
  }

  /** Only one event can be live; end any left over from an earlier spec. */
  async endLiveEvents(): Promise<void> {
    const events = await this.call<{ id: string; status: string }[]>('GET', '/admin/events');
    for (const event of events.filter((e) => e.status === 'live')) {
      await this.call('POST', `/admin/events/${event.id}/end`);
    }
  }

  async createEvent(name: string, story?: string, experience?: unknown): Promise<{ id: string; name: string }> {
    return this.call('POST', '/admin/events', { name, story, experience });
  }

  /** Upload raw image bytes; returns the asset id (the SHA-256 of the bytes). */
  async uploadImage(bytes: Buffer, contentType = 'image/png'): Promise<string> {
    const response = await this.http.post(`${API_URL}/admin/assets`, {
      headers: { 'Content-Type': contentType },
      data: bytes,
    });
    expect(response.status(), await response.text()).toBe(201);
    return (await response.json()).id;
  }

  async updateEvent(eventId: string, fields: { name: string; story: string | null }): Promise<void> {
    await this.call('PUT', `/admin/events/${eventId}`, fields);
  }

  async addTier(eventId: string, order: number, overrides: Partial<Record<string, unknown>> = {}): Promise<Tier> {
    return this.call('POST', `/admin/events/${eventId}/tiers`, {
      order,
      name: `Tier ${order}`,
      system_prompt: `You guard BTB{E2E_TIER_${order}}.`,
      base_points: 100 * order,
      objective_title: `Objective ${order}`,
      objective_description: `Get the flag for tier ${order}.`,
      solve_strategy: 'submit_flag',
      flag: `BTB{E2E_TIER_${order}}`,
      ...overrides,
    });
  }

  async addHint(tierId: string, order: number, penalty: number, text: string): Promise<Hint> {
    return this.call('POST', `/admin/tiers/${tierId}/hints`, { order, text, penalty_points: penalty });
  }

  async activate(eventId: string): Promise<void> {
    await this.call('POST', `/admin/events/${eventId}/activate`);
  }

  async summary(eventId: string): Promise<{
    event: { name: string; status: string; story: string | null };
    tiers: { tier: Tier & { base_points: number }; hints: Hint[] }[];
  }> {
    return this.call('GET', `/admin/events/${eventId}/summary`);
  }

  async events(): Promise<{ id: string; name: string; status: string }[]> {
    return this.call('GET', '/admin/events');
  }

  /** Create a participant and return the one-time password. */
  async createParticipant(username: string, displayName?: string): Promise<string> {
    const created = await this.call<{ one_time_password: string }>('POST', '/admin/users', {
      username,
      display_name: displayName,
    });
    return created.one_time_password;
  }
}

/** A short unique suffix so names never collide across specs or reruns. */
export function unique(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
}
