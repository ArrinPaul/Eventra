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
  // BUG social-7: a profile has no report control.
  await page.getByRole('button', { name: /report/i }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('a person can be blocked from their profile', async ({ as }) => {
  const page = await as('vol');
  await page.goto('/profile/sam');
  // BUG social-8: a profile has no block control, so a blocked person cannot be hidden.
  await page.getByRole('button', { name: /block/i }).click();
  await expect(page.getByRole('button', { name: /unblock/i })).toBeVisible();
});

test('the profile with its follow control fits a phone', async ({ as }) => {
  const page = await as('vol', { phone: true });
  await page.goto('/profile/sam');
  await expect(page.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
  await expectFitsScreen(page);
});
