import { expect, expectFitsScreen, expectToast, test } from '../test';

// What exists today: a person can follow or unfollow another person from their profile.
// There is no control to block a person, and no control to report a person or a post.

test('a person follows someone from their profile, and it stays after a reload', async ({ as }) => {
  const page = await as('vol');
  await page.goto('/profile/sam');
  await page.getByRole('button', { name: 'Follow', exact: true }).click();
  await expectToast(page, 'Following');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Unfollow', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Unfollow', exact: true }).click();
  await expectToast(page, 'Unfollowed');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
});

test('a person can be reported from their profile', async ({ as }) => {
  const page = await as('vol');
  await page.goto('/profile/sam');
  await page.getByRole('button', { name: 'Report', exact: true }).click();
  await page.getByLabel('What is wrong?').fill('Pretends to be someone else');
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Thank you, we will look at it').first()).toBeVisible();
});

test('the profile with its follow control fits a phone', async ({ as }) => {
  const page = await as('vol', { phone: true });
  await page.goto('/profile/sam');
  await expect(page.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
  await expectFitsScreen(page);
});
