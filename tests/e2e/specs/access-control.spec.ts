/**
 * Journey: authentication and access control in the browser.
 * Bad credentials, redirects for signed-out users and wrong roles, role-based landing
 * pages, and sign-out.
 */
import { expect, test } from '@playwright/test';

import { Backend, unique } from '../support/api';
import { ADMIN_PASSWORD, ADMIN_USERNAME } from '../support/env';
import { signIn, signOut, submitLogin } from '../support/ui';

let backend: Backend;
let username: string;
let password: string;

test.beforeAll(async () => {
  backend = await Backend.asAdmin();
  username = unique('guard');
  password = await backend.createParticipant(username);
});

test.afterAll(async () => {
  await backend.dispose();
});

test('wrong password shows the backend error and stays on login', async ({ page }) => {
  await submitLogin(page, ADMIN_USERNAME, 'not-the-password');

  await expect(page.getByText('Invalid username or password.')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('signed-out visitors are sent to login from protected pages', async ({ page }) => {
  for (const path of ['/dashboard', '/tier/1', '/leaderboard', '/admin', '/admin/users']) {
    await page.goto(path);
    await expect(page, `visiting ${path}`).toHaveURL(/\/login$/);
  }
});

test('admin lands on the admin overview', async ({ page }) => {
  await signIn(page, ADMIN_USERNAME, ADMIN_PASSWORD);

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('link', { name: 'Users' }).first()).toBeVisible();
});

test('participant lands on the dashboard and cannot open admin pages', async ({ page }) => {
  await signIn(page, username, password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto('/admin/users');

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Participants' })).toHaveCount(0);
});

test('signing out ends the session', async ({ page }) => {
  await signIn(page, username, password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await signOut(page, username);
  await page.goto('/dashboard');

  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => localStorage.getItem('btb_access_token'))).toBeNull();
});
