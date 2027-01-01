import type { Page } from '@playwright/test';
import { expect, expectFitsScreen, test } from '../test';

const pointsOf = async (page: Page) => {
  const section = page.locator('section').filter({ has: page.getByText('Your points', { exact: true }) });
  const text = await section.getByText(/^[\d,]+$/).first().textContent();
  return Number(text!.replace(/,/g, ''));
};

const challenge = (page: Page, title: string) =>
  page.locator('div').filter({ has: page.getByText(title, { exact: true }) }).filter({ has: page.getByRole('button', { name: 'Join', exact: true }) }).last();

test('a post adds to the points, and the history says why', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/gamification');
  const before = await pointsOf(page);

  await page.goto('/feed');
  await page.getByRole('textbox', { name: 'New post' }).fill('Points check post');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByText('Points check post').first()).toBeVisible();

  await expect(async () => {
    await page.goto('/gamification');
    expect(await pointsOf(page)).toBe(before + 20);
  }).toPass({ timeout: 20_000 });
  await page.getByRole('tab', { name: 'History' }).click();
  await expect(page.getByText('Posting to the community').first()).toBeVisible();
});

test('the badges tab lists every badge and marks the ones not yet earned', async ({ as }) => {
  const page = await as('vol');
  await page.goto('/gamification');
  await page.getByRole('tab', { name: /Badges/ }).click();
  await expect(page.getByText('First Ticket', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Register for your first event').first()).toBeVisible();
  await expect(page.getByText('Regular', { exact: false }).first()).toBeVisible();
  await expect(page.getByText(/not yet/).first()).toBeVisible();
});

test('a challenge is joined and stays joined after a reload', async ({ as }) => {
  const page = await as('noor');
  await page.goto('/gamification');
  await page.getByRole('tab', { name: 'Challenges' }).click();
  await expect(page.getByText('Register for 3 events in one month.').first()).toBeVisible();
  await challenge(page, 'Write 5 posts.').getByRole('button', { name: 'Join', exact: true }).click();
  await expect(challenge(page, 'Write 5 posts.')).toHaveCount(0);
  await page.reload();
  await page.getByRole('tab', { name: 'Challenges' }).click();
  await expect(challenge(page, 'Write 5 posts.')).toHaveCount(0);
  await expect(challenge(page, 'Register for 3 events in one month.')).toBeVisible();
});

test('the leaderboard lists people by points and leaves out organisers and admins', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/leaderboard');
  const board = page.getByRole('list').filter({ has: page.getByText('(you)') });
  const rows = board.getByRole('listitem');
  await expect(rows.first()).toBeVisible();
  const values = await rows.evaluateAll((els) => els.map((el) => Number((el.textContent ?? '').match(/[\d,]+(?=\D*$)/)![0].replace(/,/g, ''))));
  expect(values.length).toBeGreaterThan(1);
  for (let i = 1; i < values.length; i++) expect(values[i], `row ${i + 1} is above row ${i}`).toBeLessThanOrEqual(values[i - 1]);
  await expect(board.getByRole('listitem').filter({ hasText: '(you)' })).toContainText('Ana Duarte');
  for (const name of ['Priya Raman', 'Marcus Bell', 'Dana Whitfield']) await expect(page.getByText(name, { exact: true })).toHaveCount(0);
});

test('a leaderboard name opens that person, and the way back goes to points', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/gamification');
  await page.getByRole('link', { name: 'Leaderboard', exact: true }).click();
  await expect(page).toHaveURL(/\/leaderboard$/);
  await page.getByRole('link', { name: /Tom Okafor/ }).click();
  await expect(page).toHaveURL(/\/profile\//);
  await page.goto('/leaderboard');
  await page.getByRole('main').getByRole('link', { name: 'Points and badges' }).click();
  await expect(page).toHaveURL(/\/gamification$/);
});

test('the points pages fit a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/gamification');
  await expect(page.getByText('Your points', { exact: true }).first()).toBeVisible();
  await expectFitsScreen(page);
  await page.goto('/leaderboard');
  await expect(page.getByRole('listitem').first()).toBeVisible();
  await expectFitsScreen(page);
});
