import { expect, expectFitsScreen, test } from '../test';

test('the No internet page says so and links back', async ({ as }) => {
  const visitor = await as(null, { phone: true });
  await visitor.goto('/offline');
  await expect(visitor.getByRole('heading', { name: 'No internet' })).toBeVisible();
  await expect(visitor.getByText('Your entry code is also in the email we sent when you registered.').first()).toBeVisible();
  await expect(visitor.getByRole('link', { name: 'Try again' })).toHaveAttribute('href', '/');
  await visitor.getByRole('link', { name: 'Your tickets' }).click();
  await expect(visitor).not.toHaveURL(/\/offline$/);
  await expectFitsScreen(visitor);
});
