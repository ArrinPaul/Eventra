import { eq } from 'drizzle-orm';
import { expect, expectFitsScreen, expectToast, test } from '../test';
import { db, eventId, s } from './helpers';

// The tests take down and put back the same sample event, so they run one after another.
test.describe.configure({ mode: 'serial' });

const TITLE = 'Riverside Jazz Evening';
const ID = eventId(0);
const status = async () => (await db.select({ status: s.events.status }).from(s.events).where(eq(s.events.id, ID)))[0].status;
const eventPage = (page: import('@playwright/test').Page) => page.goto(`/events/${ID}`);

test('an admin takes an event down, and it disappears for everyone but its team', async ({ as }) => {
  const visitor = await as(null);
  const ticketHolder = await as('ann');
  const organizer = await as('org');
  try {
    const page = await as('admin');
    await page.goto('/admin');
    await page.getByRole('tab', { name: 'Events', exact: true }).click();
    await expect(page.getByRole('listitem').filter({ hasText: TITLE })).toBeVisible();

    const row = page.getByRole('listitem').filter({ hasText: TITLE });
    await row.getByRole('button', { name: 'Take down', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    expect(await status()).toBe('published');

    await row.getByRole('button', { name: 'Take down', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Take down', exact: true }).click();
    await expectToast(page, 'The event is taken down');
    expect(await status()).toBe('suspended');

    await eventPage(visitor);
    await expect(visitor.getByRole('heading', { name: TITLE })).toHaveCount(0);
    await eventPage(ticketHolder);
    await expect(ticketHolder.getByRole('heading', { name: TITLE })).toHaveCount(0);
    await eventPage(organizer);
    await expect(organizer.getByRole('heading', { name: TITLE })).toBeVisible();
  } finally {
    await db.update(s.events).set({ status: 'published' }).where(eq(s.events.id, ID));
  }
});

test('an admin puts a taken-down event back, and visitors see it again', async ({ as }) => {
  await db.update(s.events).set({ status: 'suspended' }).where(eq(s.events.id, ID));
  try {
    const page = await as('admin');
    await page.goto('/admin');
    await page.getByRole('tab', { name: 'Events', exact: true }).click();
    await page.getByRole('combobox', { name: 'Which events' }).click();
    await page.getByRole('option', { name: 'Taken down', exact: true }).click();
    const row = page.getByRole('listitem').filter({ hasText: TITLE });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Put back', exact: true }).click();
    await expectToast(page, 'The event is back');
    expect(await status()).toBe('published');
    await expect(row).toContainText('Published');

    await page.getByRole('combobox', { name: 'Which events' }).click();
    await page.getByRole('option', { name: 'All events', exact: true }).click();
    await expect(page.getByRole('listitem').filter({ hasText: TITLE })).toBeVisible();

    const visitor = await as(null);
    await eventPage(visitor);
    await expect(visitor.getByRole('heading', { name: TITLE })).toBeVisible();
  } finally {
    await db.update(s.events).set({ status: 'published' }).where(eq(s.events.id, ID));
  }
});

test('the events tab lists events by status and fits a phone', async ({ as }) => {
  const page = await as('admin', { phone: true });
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Events', exact: true }).click();
  await page.getByRole('combobox', { name: 'Which events' }).click();
  await page.getByRole('option', { name: 'Over', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Climate Data Panel' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: TITLE })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Which events' }).click();
  await page.getByRole('option', { name: 'Cancelled', exact: true }).click();
  await expect(page.getByText('No events here').first()).toBeVisible();
  await expectFitsScreen(page);
});
