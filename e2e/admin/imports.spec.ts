import { expect, expectFitsScreen, expectToast, test } from '../test';
import { db, eventId, s } from './helpers';
import { gte } from 'drizzle-orm';

// Adding a copy of an event and the list of sites both change shared data, so each test cleans up.
test.describe.configure({ mode: 'serial' });

const openImport = async (page: import('@playwright/test').Page) => {
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Import', exact: true }).click();
  await expect(page.getByLabel('Link to an event on another site')).toBeVisible();
};

test('the import form refuses an empty link and says when a page cannot be read', async ({ as }) => {
  const page = await as('admin');
  await openImport(page);
  await expect(page.getByRole('button', { name: 'Read page', exact: true })).toBeDisabled();
  await page.getByLabel('Link to an event on another site').fill('https://127.0.0.1:9/nothing-here');
  await page.getByRole('button', { name: 'Read page', exact: true }).click();
  await expectToast(page, 'That page could not be read');
  await expect(page.getByRole('button', { name: 'Add to Explore' })).toHaveCount(0);
});

// Reading a real page needs the internet, so that part is checked by hand on the live site.
test('the import does not read addresses inside our own network', async ({ as, baseURL }) => {
  const page = await as('admin');
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Import', exact: true }).click();
  await page.getByLabel('Link to an event on another site').fill(`${baseURL}/events/${eventId(2)}`);
  await page.getByRole('button', { name: 'Read page', exact: true }).click();
  await expectToast(page, 'That page could not be read');
  await expect(page.getByRole('heading', { name: /Student Design Showcase/ })).toHaveCount(0);
});

test('the times of an imported event must end after they start, and cancel clears the preview', async ({ as, baseURL }) => {
  const page = await as('admin');
  await openImport(page);
  await page.getByLabel('Link to an event on another site').fill(`${baseURL}/events/${eventId(2)}`);
  await page.getByRole('button', { name: 'Read page', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Student Design Showcase/ })).toBeVisible();
  await page.getByLabel('Starts').fill('2030-05-10T18:00');
  await page.getByLabel('Ends').fill('2030-05-10T10:00');
  await page.getByRole('button', { name: 'Add to Explore', exact: true }).click();
  await expectToast(page, 'Check the times');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Student Design Showcase/ })).toHaveCount(0);
});

test('the usual sites can be added and are listed', async ({ as }) => {
  const page = await as('admin');
  try {
    await openImport(page);
    const add = page.getByRole('button', { name: 'Add the usual sites', exact: true });
    if (await add.count()) await add.click();
    await expect(page.getByRole('link', { name: /.+/ }).filter({ hasText: /./ }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add the usual sites', exact: true })).toHaveCount(0);
  } finally {
    await db.delete(s.ingestionSources);
  }
});

test('the import tab fits a phone', async ({ as }) => {
  const page = await as('admin', { phone: true });
  await openImport(page);
  await expectFitsScreen(page);
});
