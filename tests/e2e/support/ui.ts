/** Browser actions shared by several journeys. */
import { expect, type Page } from '@playwright/test';

import { ui } from './copy';

/**
 * Wait until a client-side navigation has fully settled.
 *
 * Known app behavior (reported in T.5): Layout's page transition
 * (`AnimatePresence mode="wait"` keyed by location) first renders the new page inside the
 * exiting wrapper, then mounts it again in a fresh wrapper once the exit animation ends,
 * about 0.5 s after the URL changes. Anything typed during that window is lost and the page
 * refetches. `waitForLoadState` can't detect this, because a single-page app never fires a
 * new load event.
 *
 * The check: the page wrapper (`main > div`) is fully opaque and has been the same DOM node,
 * for the same URL, for 300 ms. The exiting wrapper is fading out, so it never qualifies.
 * Signed-out pages (login) render without Layout's wrapper and have no transition; for
 * those only the URL has to stay put for 300 ms.
 */
export async function settle(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      type Marked = { __settleUrl?: string; __settleSince?: number };
      const wrapper = document.querySelector('main > div') as (HTMLElement & Marked) | null;
      if (wrapper && getComputedStyle(wrapper).opacity !== '1') {
        wrapper.__settleSince = undefined;
        return false;
      }
      const holder = (wrapper ?? document.documentElement) as HTMLElement & Marked;
      const now = performance.now();
      if (holder.__settleUrl !== location.href || holder.__settleSince === undefined) {
        holder.__settleUrl = location.href;
        holder.__settleSince = now;
        return false;
      }
      return now - holder.__settleSince >= 300;
    },
    undefined,
    { polling: 50 },
  );
}

/** Click a navigation control, wait for the URL, and let the page settle. */
export async function navigate(page: Page, click: () => Promise<void>, url: RegExp): Promise<void> {
  await click();
  await expect(page).toHaveURL(url);
  await settle(page);
}

/** Fill and submit the login form without assuming the outcome. */
export async function submitLogin(page: Page, username: string, password: string): Promise<void> {
  await page.goto('/login');
  await settle(page);
  await page.getByPlaceholder(ui.login.usernamePlaceholder).fill(username);
  await page.getByPlaceholder(ui.login.passwordPlaceholder).fill(password);
  await page.getByRole('button', { name: ui.login.submitButton, exact: true }).click();
}

/** Sign in successfully and wait for the landing page to settle. */
export async function signIn(page: Page, username: string, password: string): Promise<void> {
  await submitLogin(page, username, password);
  await expect(page).not.toHaveURL(/\/login$/);
  await settle(page);
}

export async function signOut(page: Page, displayName: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(displayName, 'i') }).first().click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await settle(page);
}
