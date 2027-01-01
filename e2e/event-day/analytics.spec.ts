import { readFileSync } from 'node:fs';
import { expect, expectFitsScreen, test, type Page } from '../test';
import { sql } from '../seed';

const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const figure = (page: Page, label: string) => page.getByText(label, { exact: true }).locator('xpath=following-sibling::dd[1]');

async function truth() {
  const [t] = await sql`select count(t.id)::int as total,
      count(t.id) filter (where t.status = 'checked-in')::int as checked,
      (select count(*)::int from events e where e.organizer_id = 'org' or 'org' = any(e.co_organizer_ids)) as events
    from events e left join tickets t on t.event_id = e.id and t.status <> 'cancelled'
    where e.organizer_id = 'org' or 'org' = any(e.co_organizer_ids)`;
  return { total: t.total as number, checked: t.checked as number, events: t.events as number };
}

test('the organizer numbers match the database', async ({ as }) => {
  const page = await as('org');
  await page.goto('/organizer/analytics');
  const db = await truth();
  await expect(figure(page, 'Registrations')).toHaveText(fmt(db.total));
  await expect(figure(page, 'Came to the event')).toHaveText(`${db.total ? Math.round((db.checked / db.total) * 100) : 0}%`);
  await expect(figure(page, 'Events')).toHaveText(String(db.events));
  await expect(page.getByText('Registrations per day', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Registrations per event', { exact: true }).first()).toBeVisible();
});

test('the export button downloads the numbers per event as a spreadsheet', async ({ as }) => {
  const page = await as('org');
  await page.goto('/organizer/analytics');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: 'Export as CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('registrations.csv');
  const lines = readFileSync(await download.path(), 'utf8').split('\n');
  expect(lines[0]).toBe('title,registrations,checkedIn');
  expect(lines.length).toBeGreaterThan(1);
});

test('the export button also gives JSON', async ({ as }) => {
  const page = await as('org');
  await page.goto('/organizer/analytics');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: 'Export as JSON' }).click(),
  ]);
  const rows = JSON.parse(readFileSync(await download.path(), 'utf8'));
  expect(rows.length).toBe((await truth()).events);
});

test('the analytics page fits a phone', async ({ as }) => {
  const page = await as('org', { phone: true });
  await page.goto('/organizer/analytics');
  await expect(page.getByText('Registrations per day', { exact: true }).first()).toBeVisible();
  await expectFitsScreen(page);
});

test('someone who does not run events cannot see organizer analytics', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/organizer/analytics');
  await expect(page.getByText('Registrations per day', { exact: true })).toHaveCount(0);
});

test('/analytics does not show numbers to an organizer, only to the admin', async ({ as }) => {
  const page = await as('org');
  await page.goto('/analytics');
  await expect(page).not.toHaveURL(/\/analytics$/);
  await expect(page.getByText('Registrations per day', { exact: true })).toHaveCount(0);
});

test('/analytics is not shown to an attendee', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/analytics');
  await expect(page).not.toHaveURL(/\/analytics$/);
});
