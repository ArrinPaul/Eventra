import { sql } from '../seed';
import { expect, expectFitsScreen, test, type Page } from '../test';
import { runningEvent, addTicket, ticketStatus } from './fixtures';

const pick = async (page: Page, title: string) => {
  await page.getByRole('combobox', { name: 'Event', exact: true }).click();
  await page.getByRole('option', { name: title, exact: true }).click();
};
const typeCode = async (page: Page, code: string) => {
  await page.getByLabel('Or type the code on the ticket').fill(code);
  await page.getByRole('button', { name: 'Check in', exact: true }).click();
};
const result = (page: Page) => page.getByRole('alert').filter({ has: page.getByText(/^(Come in|Stop)$/) });

test('a ticket number typed in checks the guest in, and the database agrees', async ({ as }) => {
  const ev = await runningEvent(['ann']);
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  await typeCode(page, ev.tickets.ann.ticketNumber);
  await expect(result(page)).toContainText('Come in');
  await expect(result(page)).toContainText('Ana Duarte');
  expect((await ticketStatus(ev.tickets.ann.ticketNumber))?.status).toBe('checked-in');
  await result(page).getByRole('button', { name: 'Close', exact: true }).click();
  await expect(result(page)).toHaveCount(0);
});

test('the same ticket twice is stopped the second time', async ({ as }) => {
  const ev = await runningEvent(['ann']);
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  await typeCode(page, ev.tickets.ann.ticketNumber);
  await expect(result(page)).toContainText('Come in');
  await result(page).getByRole('button', { name: 'Scan the next one' }).click();
  await typeCode(page, ev.tickets.ann.ticketNumber);
  await expect(result(page)).toContainText('Stop');
  await expect(result(page)).toContainText('Already scanned');
});

test('a ticket for another event is refused here', async ({ as }) => {
  const ev = await runningEvent(['ines']);
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  // Ann's ticket for the seeded Riverside Jazz Evening, scanned at this event.
  await typeCode(page, 'TKT-ANNDEMO0');
  await expect(result(page)).toContainText('No ticket with this code exists for this event');
});

test('a cancelled ticket is refused', async ({ as }) => {
  const ev = await runningEvent(['ines']);
  const cancelled = await addTicket(ev.id, 'noor', 'cancelled');
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  await typeCode(page, cancelled);
  await expect(result(page)).toContainText('This ticket is cancelled');
  expect((await ticketStatus(cancelled))?.status).toBe('cancelled');
});

test('a made-up code and a random word are refused', async ({ as }) => {
  const ev = await runningEvent(['ines']);
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  await typeCode(page, 'TKT-NOPE0000');
  await expect(result(page)).toContainText('No ticket with this code exists for this event');
  await result(page).getByRole('button', { name: 'Close', exact: true }).click();
  await typeCode(page, 'hello');
  await expect(result(page)).toContainText('This is not a valid Eventra ticket code');
});

test('the check-in button waits for a code', async ({ as }) => {
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await expect(page.getByRole('button', { name: 'Check in', exact: true })).toBeDisabled();
  await page.getByLabel('Or type the code on the ticket').fill('  ');
  await expect(page.getByRole('button', { name: 'Check in', exact: true })).toBeDisabled();
});

test('a volunteer with the scan permission can scan for that event', async ({ as }) => {
  const ev = await runningEvent(['ann']);
  const page = await as('vol');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  await typeCode(page, ev.tickets.ann.ticketNumber);
  await expect(result(page)).toContainText('Come in');
});

test('someone who is not staff sees no event to scan for', async ({ as }) => {
  await runningEvent(['ann']);
  const page = await as('rival');
  await page.goto('/check-in-scanner');
  await expect(page.getByText('No events to check in for').first()).toBeVisible();
  await expect(page.getByLabel('Or type the code on the ticket')).toHaveCount(0);
});

test('a visitor who is not signed in sees no scanner', async ({ as }) => {
  const page = await as(null);
  await page.goto('/check-in-scanner');
  await expect(page.getByLabel('Or type the code on the ticket')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Scan a ticket', exact: true })).toHaveCount(0);
});

test('the camera starts and stops', async ({ as }) => {
  const ev = await runningEvent(['ann']);
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  await page.getByRole('button', { name: 'Scan a ticket', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop the camera', exact: true })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Stop the camera', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Scan a ticket', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Stop the camera', exact: true })).toHaveCount(0);
});

test('the sound switch turns on and off', async ({ as }) => {
  const page = await as('org');
  await page.goto('/check-in-scanner');
  const sound = page.getByLabel('Sound');
  await expect(sound).toHaveAttribute('aria-checked', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-checked', 'false');
});

test('the scanner fits a phone', async ({ as }) => {
  const ev = await runningEvent(['ann']);
  const page = await as('org', { phone: true });
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  await expect(page.getByRole('button', { name: 'Scan a ticket', exact: true })).toBeVisible();
  await expectFitsScreen(page);
});

test('the volunteer staff row for a new event is stored with the scan permission', async () => {
  const ev = await runningEvent(['ann']);
  const [row] = await sql`select role, permissions from event_staff where event_id = ${ev.id} and user_id = 'vol'`;
  expect(row?.permissions).toEqual(['scan_tickets']);
});
