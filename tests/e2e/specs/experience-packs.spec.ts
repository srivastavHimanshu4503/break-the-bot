/**
 * Journey: an event with its own experience pack (ADR-0014).
 * The admin uploads a prologue image and gives the event its own title, wording, login text
 * and accent colour. Before signing in, the login page already shows that pack; after
 * signing in, the dashboard uses its wording and the prologue shows the uploaded slide.
 */
import { expect, test } from '@playwright/test';

import { Backend, unique } from '../support/api';
import { API_URL } from '../support/env';
import { navigate, settle, signIn } from '../support/ui';
import { ui } from '../support/copy';

// A real 1x1 PNG, so the browser can decode it.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

let backend: Backend;
let username: string;
let password: string;
let imageId: string;
const eventName = unique('Jungle ');

test.beforeAll(async () => {
  backend = await Backend.asAdmin();
  await backend.endLiveEvents();
  imageId = await backend.uploadImage(PNG);
  const event = await backend.createEvent(eventName, 'Find the idol before nightfall.', {
    basePack: 'spider',
    themeId: 'matrix-green',
    story: { title: 'Jungle Run', prologueTitle: 'Base Camp' },
    terminology: { tier: 'Trail', tierPlural: 'Trails' },
    ui: { 'login.welcomeTitle': 'Welcome, explorer' },
    prologueSlides: [{ title: 'The jungle wakes', image: imageId }],
  });
  await backend.addTier(event.id, 1);
  await backend.activate(event.id);
  username = unique('explorer');
  password = await backend.createParticipant(username);
});

test.afterAll(async () => {
  // Leave no live event with custom copy behind for the next spec.
  await backend.endLiveEvents();
  await backend.dispose();
});

test('players see the live event’s own pack from the login page to the prologue', async ({ page }) => {
  // Before sign-in: the public pack sets the header title, login text and accent colour.
  await page.goto('/login');
  await settle(page);
  await expect(page.getByText('Jungle Run').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome, explorer' })).toBeVisible();
  const accent = await page.locator('div[style*="--theme-accent-color"]').first().getAttribute('style');
  expect(accent).toContain('#22c55e'); // matrix-green

  // Dashboard: the event's briefing and its wording for tiers.
  await signIn(page, username, password);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText('Find the idol before nightfall.')).toBeVisible();
  await expect(page.getByText(/TRAIL CENTER/)).toBeVisible(); // live badge uses the event's tier word

  // Prologue: the uploaded slide (served by the backend) replaces the bundled art.
  await navigate(
    page,
    () => page.getByRole('button', { name: ui.dashboard.enterEventButton }).click(),
    /\/events\/[^/]+\/prologue$/,
  );
  await expect(page.getByText('Base Camp')).toBeVisible();
  const slide = page.getByRole('img', { name: 'The jungle wakes' });
  await expect(slide).toHaveAttribute('src', `${API_URL}/assets/${imageId}`);
  await expect.poll(() => slide.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);
  await expect(page.getByRole('button', { name: /begin mission/i })).toBeVisible();

  // The image is served for long-term browser caching.
  const response = await page.request.get(`${API_URL}/assets/${imageId}`);
  expect(response.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
});
