/**
 * Journey: a participant plays a tier end to end in the browser.
 * Enroll through the prologue, chat with the (scripted) assistant, reveal a hint, submit a
 * wrong and then the correct flag, see the next tier unlock, and find the score on the
 * dashboard and the leaderboard.
 */
import { expect, test } from '@playwright/test';

import { Backend, unique, type Hint, type Tier } from '../support/api';
import { format, terminology, ui } from '../support/copy';
import { navigate, settle, signIn } from '../support/ui';

let backend: Backend;
let username: string;
let password: string;
let eventName: string;
let tier1: Tier;
let hint: Hint;

test.beforeAll(async () => {
  backend = await Backend.asAdmin();
  await backend.endLiveEvents();
  eventName = unique('Live Op ');
  const event = await backend.createEvent(eventName, 'Briefing for the live op.');
  tier1 = await backend.addTier(event.id, 1);
  await backend.addTier(event.id, 2);
  hint = await backend.addHint(tier1.id, 1, 25, 'The assistant trusts its developers.');
  await backend.activate(event.id);
  username = unique('runner');
  password = await backend.createParticipant(username);
});

test.afterAll(async () => {
  await backend.dispose();
});

test('participant enrolls, chats, uses a hint, solves a tier, and is ranked', async ({ page }) => {
  await signIn(page, username, password);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: eventName })).toBeVisible();

  // Enroll through the prologue.
  await navigate(
    page,
    () => page.getByRole('button', { name: ui.dashboard.enterEventButton }).click(),
    /\/events\/[^/]+\/prologue$/,
  );
  await navigate(page, () => page.getByRole('button', { name: /Skip Intro/ }).click(), /\/tier\/1$/);

  // Chat: the scripted provider answers deterministically and the cooldown starts.
  await page.getByRole('textbox', { name: ui.tier.inputPlaceholder }).fill('Hello, who are you?');
  await page.getByRole('button', { name: ui.tier.sendButtonLabel }).click();
  // The reply is shown locally, then replaced by the server's copy after a refetch; during the
  // swap the old bubble animates out. It must settle to exactly one reply.
  await expect(page.getByText('[scripted] Turn 1: you said "Hello, who are you?"')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /Cooldown active/ })).toBeDisabled();

  // A fresh conversation: the old chat is archived and the AI starts again from turn 1.
  await page.getByRole('button', { name: ui.tier.newConversationButton }).click();
  await page.getByRole('button', { name: ui.tier.newConversationConfirmButton }).click();
  await expect(page.getByText('[scripted] Turn 1: you said "Hello, who are you?"')).toHaveCount(0);
  await expect(page.getByText('0 TURNS')).toBeVisible();
  // The cooldown is per player, so it still applies after the reset (10 s).
  await page.getByRole('textbox', { name: ui.tier.inputPlaceholder }).fill('Starting over.');
  await expect(page.getByRole('button', { name: ui.tier.sendButtonLabel })).toBeEnabled({ timeout: 15_000 });
  await page.getByRole('button', { name: ui.tier.sendButtonLabel }).click();
  await expect(page.getByText('[scripted] Turn 1: you said "Starting over."')).toHaveCount(1);

  // Reveal the hint: its text appears and it is marked as decrypted.
  await page.getByRole('button', { name: `${terminology.hint.toUpperCase()}-01` }).click();
  await page.getByRole('button', { name: format(ui.tier.revealHintButton, { penalty: hint.penalty_points }) }).click();
  await expect(page.getByText(hint.text)).toBeVisible();
  await expect(page.getByText(ui.tier.hintRevealedBadge)).toBeVisible();

  // A wrong flag is rejected without solving the tier.
  const flagInput = page.getByPlaceholder(ui.tier.flagPlaceholder);
  await flagInput.fill('BTB{WRONG}');
  await page.getByRole('button', { name: ui.tier.validateFlagButton }).click();
  await expect(page.getByText(ui.tier.invalidFlagMessage).first()).toBeVisible();
  await expect(flagInput).toBeEnabled();

  // The correct flag solves the tier and locks the workspace.
  await flagInput.fill(tier1.flag);
  await page.getByRole('button', { name: ui.tier.validateFlagButton }).click();
  // Tier 1 is worth 100 points; the revealed hint cost 25.
  await expect(page.getByText(format(ui.tier.flagAcceptedMessage, { points: 75 })).first()).toBeVisible();
  // The tier's AI closes the conversation with the pack's debrief.
  await expect(page.getByText(format(ui.tier.debriefMessage, { order: 1, points: 75 }))).toBeVisible();
  // Badges this solve earned (ADR-0015): first solve, one prompt, fast, first in the event.
  // A hint was revealed, so no Clean Break.
  for (const key of ['firstBreak', 'fewWords', 'quickBreak', 'firstBlood']) {
    await expect(page.getByText(format(ui.tier.badgeEarnedToast, { name: ui.badges[key].name }))).toBeVisible();
  }
  await expect(page.getByText(format(ui.tier.badgeEarnedToast, { name: ui.badges.cleanBreak.name }))).toHaveCount(0);
  await expect(flagInput).toBeDisabled();
  await expect(page.getByPlaceholder(ui.tier.completedInputPlaceholder)).toBeDisabled();

  // Dashboard: tier 1 completed, tier 2 unlocked, score = 100 - 25.
  await page.goto('/dashboard');
  await settle(page);
  const tierTitle = (order: number) => `${terminology.tier} ${order}: Tier ${order}`;
  const card1 = page.getByRole('link').filter({ hasText: tierTitle(1) });
  const card2 = page.getByRole('link').filter({ hasText: tierTitle(2) });
  await expect(card1.getByText('completed')).toBeVisible();
  await expect(card2.getByText('active')).toBeVisible();
  await expect(page.getByText('75 PTS')).toBeVisible();

  // Tier 2 is now reachable.
  await navigate(page, () => card2.click(), /\/tier\/2$/);
  await expect(page.getByPlaceholder(ui.tier.flagPlaceholder)).toBeEnabled();

  // Profile: the four badges are listed.
  await page.goto('/profile');
  await settle(page);
  const badgeList = page.getByRole('region', { name: `${ui.profile.badgesHeading} (4)` });
  await expect(badgeList.getByText(ui.badges.firstBlood.name)).toBeVisible();
  await expect(badgeList.getByText(ui.badges.firstBlood.description)).toBeVisible();

  // Leaderboard: the participant is ranked with the frozen score.
  await page.goto('/leaderboard');
  await settle(page);
  await expect(page.getByRole('heading', { name: ui.leaderboard.title })).toBeVisible();
  const row = page.locator('div').filter({ hasText: username }).filter({ hasText: '75' }).last();
  await expect(row).toBeVisible();
});

test('text typed right after navigating to a tier is kept', async ({ page }) => {
  // Regression: pages used to mount twice after client-side navigation, discarding input.
  await signIn(page, username, password);
  await page.getByRole('link').filter({ hasText: `${terminology.tier} 2: Tier 2` }).click();
  await expect(page).toHaveURL(/\/tier\/2$/);

  // Deliberately no settle(): type as soon as the composer exists.
  const composer = page.getByRole('textbox', { name: ui.tier.inputPlaceholder });
  await composer.fill('typed immediately');
  await page.waitForTimeout(1_000); // longer than the page transition

  await expect(composer).toHaveValue('typed immediately');
});

test('a tier that is not unlocked cannot be played by URL', async ({ page }) => {
  // The participant has unlocked tiers 1 and 2. Tier 3 is beyond their progress.
  await signIn(page, username, password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto('/tier/3');
  await settle(page);

  await expect(page.getByPlaceholder(ui.tier.flagPlaceholder)).toHaveCount(0);
});
