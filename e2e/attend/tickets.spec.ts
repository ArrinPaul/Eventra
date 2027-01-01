import { eventId } from '../seed';
import { expect, expectFitsScreen, test } from '../test';

// The sample data: ann has an upcoming ticket for Riverside Jazz Evening (entry code 482913) and a checked-in ticket, TKT-ANNDEMO6, for Climate Data Panel.
const JAZZ = 'Riverside Jazz Evening';

test('a ticket shows its QR code, and Show code opens it big with the six digits', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/tickets');
  await expect(page.getByRole('heading', { name: JAZZ })).toBeVisible();
  await expect(page.getByText('482913').first()).toBeVisible();
  await expect(page.locator('article').filter({ hasText: JAZZ }).locator('svg').first()).toBeVisible();

  await page.locator('article').filter({ hasText: JAZZ }).getByRole('button', { name: 'Show code' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: JAZZ })).toBeVisible();
  await expect(dialog.locator('svg').first()).toBeVisible();
  await expect(dialog.getByText('482913').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('Print or save PDF opens the ticket on its own page', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/tickets');
  const popupPromise = page.waitForEvent('popup');
  await page.locator('article').filter({ hasText: JAZZ }).getByRole('button', { name: 'Print or save PDF' }).click();
  const popup = await popupPromise;
  await expect(popup.locator('body')).toContainText(JAZZ);
  await expect(popup.locator('body')).toContainText('482913');
});

test('Calendar offers each calendar, and the .ics file downloads', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/tickets');
  const card = page.locator('article').filter({ hasText: JAZZ });
  await card.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.getByRole('menuitem', { name: /Google Calendar/ })).toHaveAttribute('href', /calendar\.google\.com/);
  await expect(page.getByRole('menuitem', { name: /Outlook/ })).toHaveAttribute('href', /outlook/);
  await expect(page.getByRole('menuitem', { name: /Yahoo/ })).toHaveAttribute('href', /yahoo/);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: /Apple \/ iCal/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.ics$/);
});

test('the Past tab lists checked-in tickets with their badge', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/tickets');
  await page.getByRole('tab', { name: /Past/ }).click();
  await expect(page.getByText('Climate Data Panel').first()).toBeVisible();
  await expect(page.getByText('Checked in', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('TKT-ANNDEMO6').first()).toBeVisible();
});

test('a person cannot open somebody else’s ticket, even from the address', async ({ as }) => {
  const page = await as('noor');
  await page.goto(`/tickets?event=${eventId(0)}`); // ann's and ines's event; noor has no ticket there
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('TKT-ANNDEMO0')).toHaveCount(0);
  await expect(page.getByText('TKT-ANNDEMO6')).toHaveCount(0);
});

test('a visitor is sent to log in to see tickets', async ({ as }) => {
  const page = await as(null);
  await page.goto('/tickets');
  await expect(page).toHaveURL(/\/login/);
});

test('/ticketing leads to the tickets', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/ticketing');
  await expect(page).toHaveURL(/\/tickets/);
});

test('the tickets and the ticket dialog fit a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/tickets');
  await expect(page.getByRole('heading', { name: JAZZ })).toBeVisible();
  await expectFitsScreen(page);
  await page.locator('article').filter({ hasText: JAZZ }).getByRole('button', { name: 'Show code' }).click();
  await expect(page.getByRole('dialog').getByText('482913')).toBeVisible();
  await expectFitsScreen(page);
});
