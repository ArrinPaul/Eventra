import { expect, expectFitsScreen, test } from '../test';

// /map is not a page of its own: maps belong to events, so the address sends people to Explore.

test('a visitor who opens /map is sent to Explore', async ({ as }) => {
  const page = await as(null);
  await page.goto('/map');
  await expect(page).toHaveURL(/\/explore/);
  await expect(page.getByRole('heading', { name: /What.s on/ })).toBeVisible();
});

test('a signed-in person who opens /map is sent to Explore', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/map');
  await expect(page).toHaveURL(/\/explore/);
  await expect(page.getByText('Wrong door')).toHaveCount(0);
});

test('the map fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/map');
  await expect(page).toHaveURL(/\/explore/);
  await expectFitsScreen(page);
});
