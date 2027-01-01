import { expect, expectFitsScreen, test } from '../test';

const fillBasics = async (page: import('@playwright/test').Page, title: string) => {
  await page.goto('/events/create');
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Category').click();
  await page.getByRole('option', { name: 'Workshop' }).click();
  await page.getByLabel('Description').fill('A short hands-on session for people who want to learn by doing.');
  await page.getByLabel('Start date').fill('2027-06-10');
  await page.getByLabel('Start time').fill('10:00');
  await page.getByLabel('End date').fill('2027-06-10');
  await page.getByLabel('End time').fill('13:00');
};

const pick = async (page: import('@playwright/test').Page, label: string, option: string) => {
  await page.getByLabel(label, { exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
};

test('an organizer publishes an event and a visitor can open it', async ({ as }) => {
  const page = await as('org');
  const title = `Publish Test ${Date.now()}`;
  await fillBasics(page, title);
  await page.getByLabel('Venue').fill('Room 1, Test Block');
  await pick(page, 'Status', 'Published: people can register');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  const visitor = await as(null);
  await visitor.goto(new URL(page.url()).pathname);
  await expect(visitor.getByRole('heading', { name: title })).toBeVisible();
});

test('an organizer saves an event as a draft, and a visitor cannot see it', async ({ as }) => {
  const page = await as('org');
  const title = `Draft Test ${Date.now()}`;
  await fillBasics(page, title);
  await page.getByLabel('Venue').fill('Room 2, Test Block');
  await pick(page, 'Status', 'Draft: only your team can see it');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
  const path = new URL(page.url()).pathname;
  await page.reload();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  const visitor = await as(null);
  await visitor.goto(path);
  await expect(visitor.getByRole('heading', { name: title })).toHaveCount(0);
});

test('a missing title is refused with a message and nothing is saved', async ({ as }) => {
  const page = await as('org');
  await page.goto('/events/create');
  await page.getByLabel('Title').fill('Hi');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByText('Use at least 3 characters').first()).toBeVisible();
  await expect(page).toHaveURL(/\/events\/create$/);
});

test('an end before the start on another day is refused', async ({ as }) => {
  const page = await as('org');
  await fillBasics(page, `Bad Dates ${Date.now()}`);
  await page.getByLabel('Venue').fill('Room 3');
  await page.getByLabel('Start date').fill('2027-06-12');
  await page.getByLabel('End date').fill('2027-06-10');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByText('The event must end after it starts').first()).toBeVisible();
  await expect(page).toHaveURL(/\/events\/create$/);
});

test('an online event asks for an online place instead of a venue', async ({ as }) => {
  const page = await as('org');
  await fillBasics(page, `Online Event ${Date.now()}`);
  await pick(page, 'Format', 'Online');
  await expect(page.getByLabel('Where online?')).toBeVisible();
  await page.getByLabel('Where online?').fill('Video room, open to all');
  await pick(page, 'Status', 'Draft: only your team can see it');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
});

test('an in-person event keeps the venue and a private event is saved as private', async ({ as }) => {
  const page = await as('org');
  const title = `Private Venue ${Date.now()}`;
  await fillBasics(page, title);
  await pick(page, 'Format', 'In person');
  await page.getByLabel('Venue').fill('Private Hall, Block C');
  await pick(page, 'Who can see it?', 'Private: guest list only');
  await pick(page, 'Status', 'Draft: only your team can see it');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
  const path = new URL(page.url()).pathname;
  await page.goto(`${path}/edit`);
  await expect(page.getByLabel('Venue')).toHaveValue('Private Hall, Block C');
  await expect(page.getByLabel('Who can see it?')).toHaveText('Private: guest list only');
});

test('a visitor and a student cannot open the create page', async ({ as }) => {
  const visitor = await as(null);
  await visitor.goto('/events/create');
  await expect(visitor).not.toHaveURL(/events\/create/);
  const student = await as('ann');
  await student.goto('/events/create');
  await expect(student).not.toHaveURL(/events\/create/);
});

test('a cover picture cannot be uploaded in the test setup and the app says so', async ({ as }) => {
  const page = await as('org');
  await page.goto('/events/create');
  await page.locator('input[type=file]').setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') });
  await expect(page.getByText('Image upload failed').first()).toBeVisible();
});

test('the create form fits a phone', async ({ as }) => {
  const page = await as('org', { phone: true });
  await page.goto('/events/create');
  await expect(page.getByLabel('Title')).toBeVisible();
  await expectFitsScreen(page);
});
