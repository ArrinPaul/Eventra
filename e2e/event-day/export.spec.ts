import { readFileSync } from 'node:fs';
import { expect, expectFitsScreen, test, type Page } from '../test';
import { sql } from '../seed';

async function download(page: Page, format: 'CSV' | 'JSON', section: string) {
  const row = page.getByRole('listitem').filter({ hasText: section });
  await row.getByRole('button', { name: 'Export', exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: `Export as ${format}` }).click(),
  ]);
  return { name: file.suggestedFilename(), text: readFileSync(await file.path(), 'utf8') };
}

test('an attendee downloads their tickets as CSV with the right cells', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/export');
  const file = await download(page, 'CSV', 'Tickets');
  expect(file.name).toBe('my-tickets.csv');
  const lines = file.text.split('\n');
  expect(lines[0]).toBe('event,ticket,status,registered');
  expect(file.text).toContain('"Riverside Jazz Evening","TKT-ANNDEMO0","confirmed"');
});

test('an attendee downloads their tickets as JSON', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/export');
  const file = await download(page, 'JSON', 'Tickets');
  expect(file.name).toBe('my-tickets.json');
  const rows = JSON.parse(file.text);
  expect(rows.find((r: any) => r.ticket === 'TKT-ANNDEMO0')).toMatchObject({ event: 'Riverside Jazz Evening', status: 'confirmed' });
});

test('an attendee with no events to organize sees none yet and no button', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/export');
  const row = page.getByRole('listitem').filter({ hasText: 'Events you organize' });
  await expect(row.getByText('None yet').first()).toBeVisible();
  await expect(row.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0);
});

test('an organizer downloads their events as CSV and JSON', async ({ as }) => {
  const page = await as('org');
  await page.goto('/export');
  const csv = await download(page, 'CSV', 'Events you organize');
  expect(csv.name).toBe('my-events.csv');
  expect(csv.text.split('\n')[0]).toBe('title,category,date,format,capacity,registered');
  expect(csv.text).toContain('"Riverside Jazz Evening","Social"');
  const json = await download(page, 'JSON', 'Events you organize');
  expect(JSON.parse(json.text).find((r: any) => r.title === 'Riverside Jazz Evening')).toMatchObject({ category: 'Social', capacity: 120 });
});

test('a title that starts like a formula is neutralised in the spreadsheet file', async ({ as }) => {
  const hostile = `=HYPERLINK("http://example.invalid","open")`;
  const slug = `qa-formula-${Date.now()}`;
  await sql`insert into events (slug, title, description, start_date, end_date, category, status, type, location, capacity, registered_count, organizer_id, waitlist_enabled, visibility, target_audience)
    values (${slug}, ${hostile}, 'Formula test.', now() + interval '50 days', now() + interval '50 days 2 hours', 'Meetup', 'published', 'physical', ${sql.json({ venue: 'QA' })}, 10, 0, 'org', false, 'public', 'Both')`;
  const page = await as('org');
  await page.goto('/export');
  const file = await download(page, 'CSV', 'Events you organize');
  expect(file.text).toContain(`"'=HYPERLINK(""http://example.invalid"",""open"")"`);
  expect(file.text.split('\n').some((line) => line.startsWith('='))).toBe(false);
  expect(file.text.split('\n').some((line) => line.startsWith('"='))).toBe(false);
});

test('the page only offers what it can give: CSV and JSON, no PDF', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/export');
  await expect(page.getByText(/PDF/)).toHaveCount(0);
});

test('a visitor is sent to log in', async ({ as }) => {
  const page = await as(null);
  await page.goto('/export');
  await expect(page).toHaveURL(/\/login/);
});

test('the export page fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/export');
  await expect(page.getByRole('heading', { name: 'Tickets' })).toBeVisible();
  await expectFitsScreen(page);
});
