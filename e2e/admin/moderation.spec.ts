import { expect, expectFitsScreen, test } from '../test';

test('the moderation list shows events by status', async ({ as }) => {
  const page = await as('admin');
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Events', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Open Source Meetup' })).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Which events' }).click();
  await page.getByRole('option', { name: 'Draft', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Alumni Career Fair' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Riverside Jazz Evening' })).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Which events' }).click();
  await page.getByRole('option', { name: 'Happening now', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Open Source Meetup' })).toBeVisible();

  await page.getByRole('combobox', { name: 'Which events' }).click();
  await page.getByRole('option', { name: 'All events', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Alumni Career Fair' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Climate Data Panel' })).toBeVisible();
});

test('a person can report a post, and the report reaches the admin', async ({ as }) => {
  const person = await as('ann');
  await person.goto('/feed');
  const post = person.getByRole('article').filter({ hasText: 'Photos from last week are up' });
  await expect(post).toBeVisible();
  // BUG admin-2: posts have no Report button, so nothing can be reported and the admin has no queue.
  await expect(post.getByRole('button', { name: /report/i })).toBeVisible();
});

test('an admin sees reported posts, people and events in a queue and closes each report', async ({ as }) => {
  const page = await as('admin');
  await page.goto('/admin');
  // BUG admin-3: the admin page has no Reports tab, so reports cannot be decided or closed.
  await expect(page.getByRole('tab', { name: 'Reports', exact: true })).toBeVisible();
});

test('the moderation list fits a phone', async ({ as }) => {
  const page = await as('admin', { phone: true });
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Events', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Which events' })).toBeVisible();
  await expectFitsScreen(page);
});
