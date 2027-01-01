import { expect, expectFitsScreen, test } from '../test';
import { newEvent } from './events';

const H = 3_600_000;
const monthLong = (d: Date) => d.toLocaleString('en-US', { month: 'long' });
const monthHeading = (d: Date) => `${monthLong(d)} ${d.getFullYear()}`;

/** Two days from now at noon, so that it is a day of its own in the calendar. */
function dayAhead(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(12, 0, 0, 0);
  return d;
}

test('a visitor who opens the calendar is sent to log in', async ({ as }) => {
  const page = await as(null);
  await page.goto('/calendar');
  await expect(page).toHaveURL(/\/login/);
});

test('the calendar opens on this month, with today selected', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/calendar');
  const now = new Date();
  await expect(page.getByRole('heading', { name: monthHeading(now) })).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(`^${now.getDate()} ${monthLong(now)},`) })).toHaveAttribute('aria-pressed', 'true');
});

test('Next, Previous and Today change the month', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/calendar');
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.getByRole('heading', { name: monthHeading(next) })).toBeVisible();
  await page.getByRole('button', { name: 'Previous month' }).click();
  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(page.getByRole('heading', { name: monthHeading(prev) })).toBeVisible();
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('heading', { name: monthHeading(now) })).toBeVisible();
});

test('a day with an event lists it, and the event opens', async ({ as }) => {
  const when = dayAhead(2);
  const event = await newEvent({ title: 'QA calendar day', startDate: when, endDate: new Date(when.getTime() + H) });
  const page = await as('ann');
  await page.goto('/calendar');
  if (when.getMonth() !== new Date().getMonth()) await page.getByRole('button', { name: 'Next month' }).click();
  await page.getByRole('button', { name: new RegExp(`^${when.getDate()} ${monthLong(when)},`) }).click();
  await page.getByRole('link', { name: /QA calendar day/ }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${event.id}`));
});

test('drafts and private events are not on the calendar', async ({ as }) => {
  const when = dayAhead(3);
  const end = new Date(when.getTime() + H);
  await newEvent({ title: 'QA calendar shown', startDate: when, endDate: end });
  await newEvent({ title: 'QA calendar draft', startDate: when, endDate: end, status: 'draft' });
  await newEvent({ title: 'QA calendar private', startDate: when, endDate: end, visibility: 'private' });
  const page = await as('ann');
  await page.goto('/calendar');
  if (when.getMonth() !== new Date().getMonth()) await page.getByRole('button', { name: 'Next month' }).click();
  await page.getByRole('button', { name: new RegExp(`^${when.getDate()} ${monthLong(when)},`) }).click();
  await expect(page.getByRole('link', { name: /QA calendar shown/ })).toBeVisible();
  await expect(page.getByText('QA calendar draft')).toHaveCount(0);
  await expect(page.getByText('QA calendar private')).toHaveCount(0);
});

test('an empty day says so', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/calendar');
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Next month' }).click();
  await page.getByRole('button', { name: /, 0 events$/ }).first().click();
  await expect(page.getByText('Nothing on this day.').first()).toBeVisible();
});

test('the calendar fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/calendar');
  await expect(page.getByRole('button', { name: 'Next month' })).toBeVisible();
  await expectFitsScreen(page);
});
