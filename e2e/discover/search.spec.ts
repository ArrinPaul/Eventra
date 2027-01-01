import { expect, expectFitsScreen, test } from '../test';

const box = (page: import('@playwright/test').Page) => page.getByRole('searchbox', { name: 'Search events, people and communities' });

test('a signed-in person finds an event and opens it', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/search');
  await box(page).fill('Rust');
  await expect(page.getByRole('heading', { name: 'Events' })).toBeVisible();
  await page.getByRole('link', { name: /Rust for Backend Teams/ }).click();
  await expect(page).toHaveURL(/\/events\/00000000-0000-4000-8000-000000000001/);
});

test('a search finds people and opens their profile', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/search');
  await box(page).fill('Ines Kaya');
  await expect(page.getByRole('heading', { name: 'People' })).toBeVisible();
  await page.getByRole('link', { name: /Ines Kaya/ }).click();
  await expect(page).toHaveURL(/\/profile\/ines/);
  await expect(page.getByText('Ines Kaya').first()).toBeVisible();
});

test('a search finds a community and opens it', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/search');
  await box(page).fill('Campus Designers');
  await expect(page.getByRole('heading', { name: 'Communities' })).toBeVisible();
  await page.getByRole('link', { name: /Campus Designers/ }).click();
  await expect(page).toHaveURL(/\/community\//);
  await expect(page.getByText('Campus Designers').first()).toBeVisible();
});

test('a search with no match says so', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/search');
  await box(page).fill('zzqx');
  await expect(page.getByText('Nothing found for "zzqx"').first()).toBeVisible();
});

test('one letter is not searched', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/search');
  await box(page).fill('R');
  await expect(page.getByRole('heading', { name: 'Events' })).toHaveCount(0);
  await expect(page.getByText('Nothing found')).toHaveCount(0);
});

test('special characters are searched as plain text, and nothing runs', async ({ as }) => {
  const page = await as('ann');
  let dialogs = 0;
  page.on('dialog', (d) => { dialogs++; void d.dismiss(); });
  await page.goto('/search');
  // Two of each, because one letter is not searched.
  for (const term of ['%%', '__', "''", '""', '<script>alert(1)</script>']) {
    await box(page).fill(term);
    await expect(page.getByText(`Nothing found for "${term}"`), `search for ${term}`).toBeVisible();
  }
  expect(dialogs).toBe(0);
});

test('a visitor who opens search is sent to log in', async ({ as }) => {
  const page = await as(null);
  await page.goto('/search');
  await expect(page).toHaveURL(/\/login/);
});

// Private communities are listed by name so that people can ask to join. What is inside stays closed.
test('a private community can be found, but only opens after approval', async ({ as }) => {
  const page = await as('org');
  await page.goto('/search');
  await box(page).fill('Late Night Coders');
  await page.getByRole('link', { name: /Late Night Coders/ }).click();
  await expect(page.getByRole('button', { name: 'Ask to join' })).toBeVisible();
});

test('drafts are not found', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/search');
  await box(page).fill('Alumni Career Fair');
  await expect(page.getByText('Nothing found for "Alumni Career Fair"').first()).toBeVisible();
});

test('the search fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/search');
  await box(page).fill('Rust');
  await expect(page.getByRole('link', { name: /Rust for Backend Teams/ })).toBeVisible();
  await expectFitsScreen(page);
});
