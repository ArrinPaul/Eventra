import { expect, expectFitsScreen, test } from '../test';

// ann is registered for Riverside Jazz Evening (one session) and Hackathon (Opening, Rust in small services, Design critique: the last two overlap).

test('the agenda lists the sessions of the events a person is registered for', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/agenda');
  await expect(page.getByText('Opening and team forming').first()).toBeVisible();
  await expect(page.getByText('Rust in small services').first()).toBeVisible();
  await expect(page.getByText('First set').first()).toBeVisible();
  await expect(page.getByText('Priya Raman').first()).toBeVisible();
});

test('a session can be added to the plan, and it stays there after a reload', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/agenda');
  const row = page.locator('li').filter({ hasText: 'Opening and team forming' });
  // The button changes at once, so wait for the server too before reloading.
  await Promise.all([page.waitForResponse((r) => r.request().method() === 'POST'), row.getByRole('button', { name: 'Add to plan' }).click()]);
  await expect(row.getByRole('button', { name: 'In my plan' })).toBeVisible();
  await page.reload();
  await expect(page.locator('li').filter({ hasText: 'Opening and team forming' }).getByRole('button', { name: 'In my plan' })).toBeVisible();

  // Take it out again, so the next run starts the same.
  await page.locator('li').filter({ hasText: 'Opening and team forming' }).getByRole('button', { name: 'In my plan' }).click();
  await expect(page.locator('li').filter({ hasText: 'Opening and team forming' }).getByRole('button', { name: 'Add to plan' })).toBeVisible();
});

test('adding a session that overlaps one in the plan warns about the clash', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/agenda');
  await page.locator('li').filter({ hasText: 'Rust in small services' }).getByRole('button', { name: 'Add to plan' }).click();
  await expect(page.locator('li').filter({ hasText: 'Rust in small services' }).getByRole('button', { name: 'In my plan' })).toBeVisible();
  await page.locator('li').filter({ hasText: 'Design critique for engineers' }).getByRole('button', { name: 'Add to plan' }).click();
  await expect(page.getByText('Two sessions at the same time').first()).toBeVisible();
  await expect(page.getByText('"Rust in small services" is also in your plan.').first()).toBeVisible();

  // Clean up: take both out again.
  await page.locator('li').filter({ hasText: 'Design critique for engineers' }).getByRole('button', { name: 'In my plan' }).click();
  await page.locator('li').filter({ hasText: 'Rust in small services' }).getByRole('button', { name: 'In my plan' }).click();
});

test('Only my plan hides the sessions that are not in the plan', async ({ as }) => {
  const page = await as('noor');
  await page.goto('/agenda');
  await expect(page.getByText('Rust in small services').first()).toBeVisible();
  await page.getByLabel('Only my plan').click();
  await expect(page.getByText('Your plan is empty').first()).toBeVisible();
  await expect(page.getByText('Rust in small services')).toHaveCount(0);
  await page.getByLabel('Only my plan').click();
  await expect(page.getByText('Rust in small services').first()).toBeVisible();
});

test('each session can be added to Google Calendar', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/agenda');
  const link = page.getByRole('link', { name: 'Add Rust in small services to Google Calendar' });
  await expect(link).toHaveAttribute('href', /calendar\.google\.com/);
  await expect(link).toHaveAttribute('target', '_blank');
});

test('the agenda fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/agenda');
  await expect(page.getByText('Rust in small services').first()).toBeVisible();
  await expectFitsScreen(page);
});

test('a visitor is sent to log in to see the agenda', async ({ as }) => {
  const page = await as(null);
  await page.goto('/agenda');
  await expect(page).toHaveURL(/\/login/);
});
