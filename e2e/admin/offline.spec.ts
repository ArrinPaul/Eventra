import { expect, expectFitsScreen, test } from '../test';
import { PASSWORD } from '../people';

test('the No internet page says so and links back', async ({ as }) => {
  const visitor = await as(null, { phone: true });
  await visitor.goto('/offline');
  await expect(visitor.getByRole('heading', { name: 'No internet' })).toBeVisible();
  await expect(visitor.getByText('Pages you opened before may still work.')).toBeVisible();
  await expect(visitor.getByRole('link', { name: 'Try again' })).toHaveAttribute('href', '/');
  await visitor.getByRole('link', { name: 'Your tickets' }).click();
  await expect(visitor).not.toHaveURL(/\/offline$/);
  await expectFitsScreen(visitor);
});

test('a ticket opened before goes offline and still opens', async ({ as }) => {
  const attendee = await as('ann');
  await attendee.goto('/tickets');
  await expect(attendee.getByText('Riverside Jazz Evening').first()).toBeVisible();

  await attendee.context().setOffline(true);
  try {
    // BUG admin-4: public/sw.js has no fetch handler, so a visited ticket is not cached and the reload fails.
    await attendee.reload();
    await expect(attendee.getByText('Riverside Jazz Evening').first()).toBeVisible();
  } finally {
    await attendee.context().setOffline(false);
  }
});

test('after signing out, the ticket can no longer be read offline', async ({ as }) => {
  // A fresh log-in, so signing out ends only this session and not the sample person's stored one.
  const attendee = await as(null);
  await attendee.goto('/login');
  await attendee.getByLabel('Email').fill('ann@example.com');
  await attendee.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await attendee.getByRole('button', { name: 'Log in', exact: true }).click();
  await attendee.goto('/tickets');
  await expect(attendee.getByText('Riverside Jazz Evening').first()).toBeVisible();
  await attendee.getByRole('button', { name: 'Sign out', exact: true }).first().click();
  await expect(attendee).toHaveURL(/\/$/);

  await attendee.context().setOffline(true);
  try {
    await attendee.goto('/tickets');
    await expect(attendee.getByText('Riverside Jazz Evening')).toHaveCount(0);
  } finally {
    await attendee.context().setOffline(false);
  }
});
