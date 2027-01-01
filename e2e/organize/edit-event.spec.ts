import { expect, expectFitsScreen, latestEmail, test } from '../test';
import { emailOf } from '../people';
import { addTicket as ticket, makeEvent } from './helpers';

test('an organizer changes the title of their event and everyone sees it', async ({ as }) => {
  const { id, path } = await makeEvent(`Before Edit ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/edit`);
  const title = `After Edit ${Date.now()}`;
  await page.getByLabel('Title').fill(title);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Changes saved').first()).toBeVisible();
  await page.goto(`${path}/edit`);
  await expect(page.getByLabel('Title')).toHaveValue(title);
  const visitor = await as(null);
  await visitor.goto(`/events/${id}`);
  await expect(visitor.getByRole('heading', { name: title })).toBeVisible();
});

test('an end before the start is refused when the event is edited', async ({ as }) => {
  const { path } = await makeEvent(`Dates Edit ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/edit`);
  await page.getByLabel('End date').fill('2020-01-01');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('The event must end after it starts').first()).toBeVisible();
});

test('capacity cannot go below the number already registered', async ({ as }) => {
  const { path } = await makeEvent(`Capacity Edit ${Date.now()}`, { registered: 5 });
  const page = await as('org');
  await page.goto(`${path}/edit`);
  await page.getByLabel('Capacity').fill('2');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('The event was not saved').first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Capacity')).toHaveValue('20');
});

test('a registered guest is told by email when the date of the event changes', async ({ as }) => {
  const { id, path } = await makeEvent(`Moved Event ${Date.now()}`, { registered: 1 });
  await ticket(id, 'ann');
  const page = await as('org');
  await page.goto(`${path}/edit`);
  await page.getByLabel('Start date').fill('2028-03-14');
  await page.getByLabel('End date').fill('2028-03-14');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Changes saved').first()).toBeVisible();
  const mail = await latestEmail(emailOf('ann'), /changed|moved|update/i);
  expect(mail.subject).toMatch(/changed|moved|update/i);
});

test('deleting an event with registrations cancels it and tells the attendee', async ({ as }) => {
  const title = `Cancel Me ${Date.now()}`;
  const { id } = await makeEvent(title, { registered: 1 });
  await ticket(id, 'ann');
  const page = await as('org');
  await page.goto('/organizer');
  await page.getByRole('button', { name: `More for ${title}` }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByText(/1 people are registered/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Event cancelled. Guests were told.').first()).toBeVisible();
  const visitor = await as(null);
  await visitor.goto(`/events/${id}`);
  await expect(visitor.getByText('Cancelled').first()).toBeVisible();
  const ann = await as('ann');
  await ann.goto('/notifications');
  await expect(ann.getByText('Event cancelled').first()).toBeVisible();
});

test('deleting an event nobody registered for removes it', async ({ as }) => {
  const title = `Delete Me ${Date.now()}`;
  const { id } = await makeEvent(title);
  const page = await as('org');
  await page.goto('/organizer');
  await page.getByRole('button', { name: `More for ${title}` }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByText('This cannot be undone.').first()).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Event deleted').first()).toBeVisible();
  await page.goto('/organizer');
  await expect(page.getByText(title)).toHaveCount(0);
  const visitor = await as(null);
  await visitor.goto(`/events/${id}`);
  await expect(visitor.getByRole('heading', { name: title })).toHaveCount(0);
});

test('keeping an event leaves it in place', async ({ as }) => {
  const title = `Keep Me ${Date.now()}`;
  await makeEvent(title, { registered: 1 });
  const page = await as('org');
  await page.goto('/organizer');
  await page.getByRole('button', { name: `More for ${title}` }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Keep it' }).click();
  await page.reload();
  await expect(page.getByText(title).first()).toBeVisible();
});

test('copying an event makes a draft that opens in the editor', async ({ as }) => {
  const title = `Copy Me ${Date.now()}`;
  await makeEvent(title);
  const page = await as('org');
  await page.goto('/organizer');
  await page.getByRole('button', { name: `More for ${title}` }).click();
  await page.getByRole('menuitem', { name: 'Copy' }).click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}\/edit$/);
  await expect(page.getByLabel('Title')).toHaveValue(new RegExp(title.replace(/\d+$/, '')));
});

test('someone else cannot open the edit page of this organizer event', async ({ as }) => {
  const { path } = await makeEvent(`Private Edit ${Date.now()}`);
  const rival = await as('rival');
  await rival.goto(`${path}/edit`);
  await expect(rival.getByLabel('Title')).toHaveCount(0);
  await expect(rival.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
});

test('the edit form fits a phone', async ({ as }) => {
  const { path } = await makeEvent(`Phone Edit ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto(`${path}/edit`);
  await expect(page.getByLabel('Title')).toBeVisible();
  await expectFitsScreen(page);
});
