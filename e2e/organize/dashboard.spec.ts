import { expect, expectFitsScreen, test } from '../test';
import { addTicket, makeEvent } from './helpers';

test('the dashboard lists my events under Coming up, with seats taken', async ({ as }) => {
  const title = `Dash Coming ${Date.now()}`;
  await makeEvent(title, { registered: 3, capacity: 20 });
  const page = await as('org');
  await page.goto('/organizer');
  await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
  await expect(page.getByRole('link', { name: title })).toBeVisible();
  await expect(page.getByText('3 of 20 registered').first()).toBeVisible();
  await expect(page.getByRole('tab', { name: /Coming up/ })).toBeVisible();
});

test('the Drafts tab shows drafts and the Edit button opens the editor', async ({ as }) => {
  const title = `Dash Draft ${Date.now()}`;
  const { path } = await makeEvent(title, { status: 'draft' });
  const page = await as('org');
  await page.goto('/organizer');
  await page.getByRole('tab', { name: /Drafts/ }).click();
  await expect(page.getByRole('link', { name: title })).toBeVisible();
  await page.getByRole('listitem').filter({ hasText: title }).getByRole('link', { name: 'Edit', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${path}/edit$`));
});

test('the Past tab shows finished and cancelled events, and a cancelled one says so', async ({ as }) => {
  const finished = `Dash Finished ${Date.now()}`;
  const cancelled = `Dash Cancelled ${Date.now()}`;
  await makeEvent(finished, { days: -10 });
  await makeEvent(cancelled, { days: 5, status: 'cancelled' });
  const page = await as('org');
  await page.goto('/organizer');
  await page.getByRole('tab', { name: /Past/ }).click();
  await expect(page.getByRole('link', { name: finished })).toBeVisible();
  await expect(page.getByRole('link', { name: cancelled })).toBeVisible();
  await expect(page.getByText('Cancelled', { exact: true }).first()).toBeVisible();
});

test('the title opens the event page and the Guests button opens the team and guests page', async ({ as }) => {
  const title = `Dash Links ${Date.now()}`;
  const { id, path } = await makeEvent(title, { registered: 1 });
  await addTicket(id, 'ann');
  const page = await as('org');
  await page.goto('/organizer');
  await page.getByRole('link', { name: title }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  await page.goto('/organizer');
  await page.getByRole('listitem').filter({ hasText: title }).getByRole('link', { name: 'Guests' }).click();
  await expect(page).toHaveURL(new RegExp(`/organizer/collab/${id}$`));
  await expect(page.getByRole('tab', { name: 'Guests' })).toBeVisible();
});

test('the row menu reaches tasks, updates and report for the event', async ({ as }) => {
  const title = `Dash Menu ${Date.now()}`;
  const { path } = await makeEvent(title);
  const page = await as('org');
  const open = async (item: string) => {
    await page.goto('/organizer');
    await page.getByRole('button', { name: `More for ${title}` }).click();
    await page.getByRole('menuitem', { name: item }).click();
  };
  await open('Tasks');
  await expect(page).toHaveURL(new RegExp(`${path}/tasks$`));
  await open('Send an update');
  await expect(page).toHaveURL(new RegExp(`${path}/updates$`));
  await open('Report');
  await expect(page).toHaveURL(new RegExp(`${path}/report$`));
  await open('Edit');
  await expect(page).toHaveURL(new RegExp(`${path}/edit$`));
});

test('an organizer with no events sees the empty state and a way to create one', async ({ as }) => {
  const page = await as('rival');
  await page.goto('/organizer');
  await expect(page.getByText('No events yet').first()).toBeVisible();
  await page.getByRole('link', { name: 'Create an event' }).first().click();
  await expect(page).toHaveURL(/\/events\/create$/);
});

test('the Create an event button on the dashboard opens the form', async ({ as }) => {
  const page = await as('org');
  await page.goto('/organizer');
  await page.getByRole('link', { name: 'Create an event' }).first().click();
  await expect(page).toHaveURL(/\/events\/create$/);
  await expect(page.getByRole('heading', { name: 'Create an event' })).toBeVisible();
});

test('a student is sent away from the dashboard', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/organizer');
  await expect(page.getByRole('heading', { name: 'Your events' })).toHaveCount(0);
  await expect(page).not.toHaveURL(/\/organizer$/);
});

test('the dashboard fits a phone', async ({ as }) => {
  await makeEvent(`Dash Phone ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto('/organizer');
  await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
  await expectFitsScreen(page);
});

