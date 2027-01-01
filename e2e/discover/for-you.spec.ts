import { expect, expectFitsScreen, test } from '../test';

// No AI key exists in the test environment, so these suggestions come from the interests in the profile.

test('For you gives suggestions from the interests in the profile, without an AI key', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/ai-recommendations');
  await expect(page.getByRole('heading', { name: 'For you' })).toBeVisible();
  for (const section of ['Events', 'Communities', 'People']) {
    await expect(page.getByRole('heading', { name: section, exact: true }), section).toBeVisible();
  }
  await expect(page.locator('a[href^="/events/"]').first()).toBeVisible();
  await expect(page.getByText('Wrong door')).toHaveCount(0);
});

test('each suggestion opens its page', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/ai-recommendations');
  await page.locator('a[href^="/events/"]').first().click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}/);
  await page.goto('/ai-recommendations');
  const community = page.locator('a[href^="/community/"]').first();
  if (await community.count()) {
    await community.click();
    await expect(page).toHaveURL(/\/community\//);
  }
  await page.goto('/ai-recommendations');
  const person = page.locator('a[href^="/profile/"]').first();
  if (await person.count()) {
    await person.click();
    await expect(page).toHaveURL(/\/profile\//);
  }
});

test('Change interests opens the profile', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/ai-recommendations');
  await page.getByRole('link', { name: 'Change interests' }).click();
  await expect(page).toHaveURL(/\/profile/);
});

test('/matchmaking leads to Networking', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/matchmaking');
  await expect(page).toHaveURL(/\/networking/);
  await expect(page.getByText('Wrong door')).toHaveCount(0);
});

test('a visitor who opens For you is asked to sign in', async ({ as }) => {
  const page = await as(null);
  await page.goto('/ai-recommendations');
  await expect(page).toHaveURL(/\/login/);
});

test('For you fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/ai-recommendations');
  await expect(page.getByRole('heading', { name: 'For you' })).toBeVisible();
  await expectFitsScreen(page);
});
