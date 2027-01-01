import { expect, expectFitsScreen, test } from '../test';

test('a visitor who opens Home is sent to log in', async ({ as }) => {
  const page = await as(null);
  await page.goto('/home');
  await expect(page).toHaveURL(/\/login/);
});

test('an attendee sees their next event, and its buttons lead where they say', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/home');
  await expect(page.getByRole('heading', { name: 'Your next event' })).toBeVisible();
  await expect(page.getByText(/tickets for \d+ upcoming events/).first()).toBeVisible();
  await page.getByRole('link', { name: 'Open tickets' }).click();
  await expect(page.getByRole('heading', { name: 'Tickets', exact: true })).toBeVisible();
  await page.goBack();
  await page.getByRole('link', { name: 'Plan your sessions' }).click();
  await expect(page).toHaveURL(/\/agenda/);
  await page.goto('/home');
  await page.getByRole('link', { name: 'Explore events' }).first().click();
  await expect(page).toHaveURL(/\/explore/);
});

test('the section links lead where they say', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/home');
  await page.getByRole('link', { name: 'See all' }).click();
  await expect(page).toHaveURL(/\/explore/);
  await page.goto('/home');
  await page.getByRole('main').getByRole('link', { name: 'Networking' }).click();
  await expect(page).toHaveURL(/\/networking/);
  await page.goto('/home');
  await page.getByRole('link', { name: 'Details' }).click();
  await expect(page).toHaveURL(/\/gamification/);
});

test('suggested events on Home open their pages', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/home');
  const suggested = page.getByRole('heading', { name: 'Coming up on Eventra' });
  await expect(suggested).toBeVisible();
  await page.locator('a[href^="/events/"]').first().click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}/);
});

test('every link on Home opens without an error', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/home');
  const hrefs = await page.locator('main a[href^="/"]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')!))]);
  expect(hrefs.length).toBeGreaterThan(3);
  for (const href of hrefs) {
    const response = await page.goto(href);
    expect(response?.status(), href).toBeLessThan(400);
  }
});

test('an organizer with no tickets sees the empty state and a way to explore', async ({ as }) => {
  const page = await as('org');
  await page.goto('/home');
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible();
  await expect(page.getByText('No tickets yet').first()).toBeVisible();
  await page.getByRole('link', { name: 'Explore events' }).last().click();
  await expect(page).toHaveURL(/\/explore/);
});

test('Home fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/home');
  await expect(page.getByRole('heading', { name: 'Your next event' })).toBeVisible();
  await expectFitsScreen(page);
});
