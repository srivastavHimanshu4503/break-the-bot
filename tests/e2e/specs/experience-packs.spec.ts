/**
 * Journey: an admin builds an event's own experience pack in the UI, and players get it
 * (ADR-0014).
 *
 * The admin creates the event in the form's pack editor: title, wording, login text, accent
 * colour and an uploaded prologue slide. Then, before signing in, the login page already
 * shows that pack; after signing in, the dashboard uses its wording and the prologue shows
 * the uploaded slide. On a second visit the browser serves the slide from its cache.
 */
import { expect, test, type Page } from '@playwright/test';

import { Backend, unique } from '../support/api';
import { ADMIN_PASSWORD, ADMIN_USERNAME, API_URL } from '../support/env';
import { navigate, settle, signIn, signOut } from '../support/ui';
import { ui } from '../support/copy';

// A real 1x1 PNG, so the browser can decode it.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

let backend: Backend;
let username: string;
let password: string;

test.beforeAll(async () => {
  backend = await Backend.asAdmin();
  await backend.endLiveEvents();
  username = unique('explorer');
  password = await backend.createParticipant(username);
});

test.afterAll(async () => {
  // Leave no live event with custom copy behind for the next spec.
  await backend.endLiveEvents();
  await backend.dispose();
});

async function buildJunglePack(page: Page, eventName: string): Promise<void> {
  await navigate(page, () => page.getByRole('link', { name: 'Events' }).first().click(), /\/admin\/events$/);
  await page.getByRole('button', { name: 'Create Event' }).click();
  await page.getByPlaceholder('e.g. Global Championship 2027').fill(eventName);
  await page.getByPlaceholder('Optional event story shown on the participant dashboard').fill('Find the idol before nightfall.');

  await expect(page.getByText(/public once the event is live/)).toBeVisible();
  await page.getByLabel('Title', { exact: true }).fill('Jungle Run');
  await page.getByLabel('Prologue heading').fill('Base Camp');
  await page.getByLabel('Accent colour').selectOption('matrix-green');

  await page.getByLabel('Add slide').setInputFiles({ name: 'wake.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByAltText('Slide 1 preview')).toBeVisible();
  await page.getByLabel('Slide 1 title').fill('The jungle wakes');

  await page.getByText('Debriefs (0)').click();
  await page.getByRole('button', { name: 'Add debrief for tier 1' }).click();
  await page.getByLabel('Tier 1 debrief', { exact: true }).fill('The jungle goes quiet. Trail 2 is open.');

  await page.getByText('Wording', { exact: true }).click();
  await page.getByLabel('Tier', { exact: true }).fill('Trail');
  await page.getByText('Advanced: all screen text').click();
  await page.getByText('login', { exact: true }).click();
  await page.getByLabel('login.welcomeTitle').fill('Welcome, explorer');

  await page.getByRole('button', { name: 'Create', exact: true }).click();
  const card = page.locator('div').filter({ has: page.getByRole('heading', { name: eventName }) }).last();
  await expect(card.getByText('draft')).toBeVisible();
  await card.getByRole('button', { name: 'Activate' }).click();
  await expect(card.getByText('live')).toBeVisible();
}

test('an admin builds a pack in the UI and players see it, with the slide cached', async ({ page }) => {
  const eventName = unique('Jungle ');

  await signIn(page, ADMIN_USERNAME, ADMIN_PASSWORD);
  await buildJunglePack(page, eventName);

  // The backend stored exactly the pack the admin entered, with the uploaded image.
  const stored = (await backend.events()).find((e) => e.name === eventName) as unknown as {
    experience: { prologueSlides: { title: string; image: string }[] };
  };
  expect(stored.experience).toMatchObject({
    basePack: 'break-the-bot',
    themeId: 'matrix-green',
    story: { title: 'Jungle Run', prologueTitle: 'Base Camp' },
    terminology: { tier: 'Trail' },
    ui: { 'login.welcomeTitle': 'Welcome, explorer' },
    prologueSlides: [{ title: 'The jungle wakes' }],
    debriefs: { '1': 'The jungle goes quiet. Trail 2 is open.' },
  });
  const imageId = stored.experience.prologueSlides[0].image;
  await signOut(page, 'admin');

  // Before sign-in: the public pack sets the header title, login text and accent colour.
  await page.goto('/login');
  await settle(page);
  await expect(page.getByText('Jungle Run').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome, explorer' })).toBeVisible();
  const style = await page.locator('div[style*="--theme-accent-color"]').first().getAttribute('style');
  expect(style).toContain('#22c55e'); // matrix-green

  // Dashboard: the event's briefing and its word for tiers.
  await signIn(page, username, password);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText('Find the idol before nightfall.')).toBeVisible();
  await expect(page.getByText(/TRAIL CENTER/)).toBeVisible();

  // Prologue: the uploaded slide, served by the backend, replaces the bundled art.
  await navigate(
    page,
    () => page.getByRole('button', { name: ui.dashboard.enterEventButton }).click(),
    /\/events\/[^/]+\/prologue$/,
  );
  const slideUrl = `${API_URL}/assets/${imageId}`;
  await expect(page.getByText('Base Camp')).toBeVisible();
  const slide = page.getByRole('img', { name: 'The jungle wakes' });
  await expect(slide).toHaveAttribute('src', slideUrl);
  await expect.poll(() => slide.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);

  // Second visit: the browser serves the slide from its cache, without downloading it again.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  const fromCache = new Set<string>();
  const ids = new Map<string, string>();
  cdp.on('Network.requestWillBeSent', (e) => ids.set(e.requestId, e.request.url));
  cdp.on('Network.requestServedFromCache', (e) => fromCache.add(ids.get(e.requestId) ?? ''));
  cdp.on('Network.responseReceived', (e) => {
    if (e.response.fromDiskCache || e.response.fromMemoryCache) fromCache.add(e.response.url);
  });
  await page.reload();
  await settle(page);
  await expect(page.getByRole('img', { name: 'The jungle wakes' })).toBeVisible();
  await expect.poll(() => fromCache.has(slideUrl)).toBe(true);
});
