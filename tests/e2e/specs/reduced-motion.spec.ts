/**
 * Journey: a player who has turned on "reduce motion" in their system (GX-006, GX-007).
 * The profile shows the badge as a still image instead of the swinging 3D lanyard, and
 * looping CSS animations are stopped.
 */
import { expect, test } from '@playwright/test';

import { Backend, unique } from '../support/api';
import { navigate, signIn } from '../support/ui';

let backend: Backend;
let username: string;
let password: string;

test.beforeAll(async () => {
  backend = await Backend.asAdmin();
  username = unique('calm');
  password = await backend.createParticipant(username);
});

test.afterAll(async () => {
  await backend.dispose();
});

test('with reduced motion the badge is a still image and animations stop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signIn(page, username, password);

  await navigate(page, () => page.getByRole('link', { name: /profile/i }).first().click(), /\/profile$/);

  await expect(page.getByRole('img', { name: 'Your badge' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0); // no WebGL lanyard

  // Looping Tailwind animations (pulse, spin...) run once in a near-zero time.
  const duration = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.className = 'animate-pulse';
    document.body.appendChild(probe);
    return getComputedStyle(probe).animationDuration;
  });
  expect(parseFloat(duration)).toBeLessThan(0.001);
});

test('without reduced motion the profile shows the 3D lanyard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await signIn(page, username, password);

  await navigate(page, () => page.getByRole('link', { name: /profile/i }).first().click(), /\/profile$/);

  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.getByRole('img', { name: 'Your badge' })).toHaveCount(0);
});
