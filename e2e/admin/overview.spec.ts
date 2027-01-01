import { count, avg, gte } from 'drizzle-orm';
import { expect, expectFitsScreen, test } from '../test';
import { db, figure, s } from './helpers';

const n = (value: number) => value.toLocaleString('en-US');

test('the numbers on the overview agree with the database', async ({ as }) => {
  const [people] = await db.select({ n: count() }).from(s.users);
  const [registrations] = await db.select({ n: count() }).from(s.tickets);
  const [upcoming] = await db.select({ n: count() }).from(s.events).where(gte(s.events.startDate, new Date()));
  const [rating] = await db.select({ avg: avg(s.eventFeedback.rating) }).from(s.eventFeedback);

  const page = await as('admin');
  await page.goto('/admin');
  await expect(figure(page, 'People')).toHaveText(n(Number(people.n)));
  await expect(figure(page, 'Registrations')).toHaveText(n(Number(registrations.n)));
  await expect(figure(page, 'Events coming up')).toHaveText(n(Number(upcoming.n)));
  const average = rating.avg === null ? 'None' : Number(Number(rating.avg).toFixed(1)).toString();
  await expect(figure(page, 'Average rating')).toHaveText(average);
});

test('the charts and lists load with their numbers', async ({ as }) => {
  const page = await as('admin');
  await page.goto('/admin');
  for (const title of ['New accounts per day', 'Events by category', 'Events by status', 'People by role', 'People by country']) {
    await expect(page.getByText(title, { exact: true })).toBeVisible();
  }
  await expect(page.getByText('Riverside Jazz Evening').first()).toBeVisible();
  await expect(page.getByText('Social', { exact: true }).first()).toBeVisible();
});

test('the system status says what is working and what is not set up', async ({ as }) => {
  const page = await as('admin');
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(figure(page, 'Database')).toHaveText('Working');
  // No AI key exists in the test environment, so the app must say so in plain words.
  await expect(figure(page, 'AI')).toHaveText('Not set up');
  // Email goes through the fake mailbox in the tests (SMTP_URL), so it must not say it is not set up.
  if (process.env.SMTP_URL || process.env.RESEND_API_KEY) await expect(figure(page, 'Email')).toHaveText('Working'); // BUG admin-1
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(figure(page, 'Database')).toHaveText('Working');
});

test('every tab of the admin page opens its own content', async ({ as }) => {
  const page = await as('admin');
  await page.goto('/admin');
  const tabs: [string, RegExp][] = [
    ['People', /Search people/],
    ['Events', /Which events/],
    ['Import', /Link to an event on another site/],
    ['Settings', /Parts of the app/],
    ['Numbers', /New accounts per day/],
  ];
  for (const [tab, marker] of tabs) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await expect(page.getByText(marker).first()).toBeVisible();
  }
});

test('the overview fits a phone', async ({ as }) => {
  const page = await as('admin', { phone: true });
  await page.goto('/admin');
  await expect(page.getByText('New accounts per day', { exact: true })).toBeVisible();
  await expectFitsScreen(page);
});
