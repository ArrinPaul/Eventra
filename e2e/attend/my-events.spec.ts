import { eventId } from '../seed';
import { expect, expectFitsScreen, test } from '../test';
import { makeEvent } from './helpers';

// ann is registered for Riverside Jazz Evening, Hackathon and Open Source Meetup (upcoming) and Climate Data Panel (past).

test('Upcoming lists the registered events that have not ended, each with Show ticket', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/my-events');
  await expect(page.getByRole('tab', { name: /Upcoming/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Riverside Jazz Evening' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Campus Hackathon 2027' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Climate Data Panel' })).toHaveCount(0);

  const row = page.locator('li').filter({ hasText: 'Riverside Jazz Evening' });
  await row.getByRole('link', { name: 'Show ticket' }).click();
  await expect(page).toHaveURL(new RegExp(`/tickets\\?event=${eventId(0)}`));
});

test('Past lists the events that ended, with feedback, photos and certificate links', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/my-events');
  await page.getByRole('tab', { name: /Past/ }).click();
  const row = page.locator('li').filter({ hasText: 'Climate Data Panel' });
  await expect(row).toBeVisible();

  await row.getByRole('link', { name: 'Give feedback' }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${eventId(6)}/feedback`));
  await page.goBack();

  await page.getByRole('tab', { name: /Past/ }).click();
  await page.locator('li').filter({ hasText: 'Climate Data Panel' }).getByRole('link', { name: 'Photos' }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${eventId(6)}#photos`));
  await page.goBack();

  await page.getByRole('tab', { name: /Past/ }).click();
  await page.locator('li').filter({ hasText: 'Climate Data Panel' }).getByRole('link', { name: 'Certificate' }).click();
  await expect(page).toHaveURL(/\/certificates$/);
});

test('search narrows the list, and a search that matches nothing says so', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/my-events');
  await page.getByRole('searchbox', { name: 'Search my events' }).fill('hackathon');
  await expect(page.getByRole('link', { name: 'Campus Hackathon 2027' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Riverside Jazz Evening' })).toHaveCount(0);

  await page.getByRole('searchbox', { name: 'Search my events' }).fill('no such event here');
  await expect(page.getByText('No event matches').first()).toBeVisible();
});

test('a saved event is kept under Saved until it is removed', async ({ as }) => {
  const event = await makeEvent({ title: 'My Events Test Saved', capacity: 10 });
  const page = await as('noor');
  await page.goto(`/events/${event.id}`);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/my-events');
  await page.getByRole('tab', { name: /Saved/ }).click();
  await expect(page.getByRole('link', { name: 'My Events Test Saved' })).toBeVisible();
  await page.getByRole('link', { name: 'Register' }).first().click();
  await expect(page).toHaveURL(new RegExp(`/events/${event.id}`));

  await page.goto('/my-events');
  await page.getByRole('tab', { name: /Saved/ }).click();
  await page.getByRole('button', { name: 'Remove My Events Test Saved' }).click();
  await expect(page.getByRole('link', { name: 'My Events Test Saved' })).toHaveCount(0);
  await page.reload();
  await page.getByRole('tab', { name: /Saved/ }).click();
  await expect(page.getByRole('link', { name: 'My Events Test Saved' })).toHaveCount(0);
});

test('a person with nothing in Past sees the empty message', async ({ as }) => {
  const page = await as('noor');
  await page.goto('/my-events');
  await page.getByRole('tab', { name: /Past/ }).click();
  await expect(page.getByText('Events you went to show up here').first()).toBeVisible();
});

test('a visitor is sent to log in to see my events', async ({ as }) => {
  const page = await as(null);
  await page.goto('/my-events');
  await expect(page).toHaveURL(/\/login/);
});

test('my events fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/my-events');
  await expect(page.getByRole('link', { name: 'Riverside Jazz Evening' })).toBeVisible();
  await expectFitsScreen(page);
});
