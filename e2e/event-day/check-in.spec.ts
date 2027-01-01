import { expect, expectFitsScreen, expectToast, test, type Page } from '../test';
import { runningEvent, ticketStatus } from './fixtures';

const pick = async (page: Page, title: string) => {
  await page.getByRole('combobox', { name: 'Event', exact: true }).click();
  await page.getByRole('option', { name: title, exact: true }).click();
};

test('/check-in sends you to your tickets', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/check-in');
  await expect(page).toHaveURL(/\/tickets/);
});

test('the entry code on a ticket checks the guest in', async ({ as }) => {
  const ev = await runningEvent(['ines']);
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  await page.getByLabel('Or type the code on the ticket').fill(ev.tickets.ines.entryCode);
  await page.getByRole('button', { name: 'Check in', exact: true }).click();
  await expect(page.getByRole('alert').filter({ has: page.getByText(/^(Come in|Stop)$/) })).toContainText('Ines Kaya');
  await expect(page.getByRole('alert').filter({ has: page.getByText(/^(Come in|Stop)$/) })).toContainText('Come in');
  expect((await ticketStatus(ev.tickets.ines.ticketNumber))?.status).toBe('checked-in');
});

test('a wrong entry code is refused', async ({ as }) => {
  const ev = await runningEvent(['ines']);
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  const wrong = ev.tickets.ines.entryCode === '000000' ? '111111' : '000000';
  await page.getByLabel('Or type the code on the ticket').fill(wrong);
  await page.getByRole('button', { name: 'Check in', exact: true }).click();
  await expect(page.getByRole('alert').filter({ has: page.getByText(/^(Come in|Stop)$/) })).toContainText('No ticket with this code exists for this event');
  expect((await ticketStatus(ev.tickets.ines.ticketNumber))?.status).toBe('confirmed');
});

test('the guest list is saved on this device', async ({ as }) => {
  const ev = await runningEvent(['ann', 'ines']);
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  await expect(page.getByText('Save the guest list on this device before the doors open.').first()).toBeVisible();
  await page.getByRole('button', { name: 'Save the list', exact: true }).click();
  await expectToast(page, 'List downloaded');
  await expect(page.getByText('2 people are on this device.').first()).toBeVisible();
  await page.reload();
  await pick(page, ev.title);
  await expect(page.getByText('2 people are on this device.').first()).toBeVisible();
});

test('closing check-in expires the tickets nobody used', async ({ as }) => {
  const ev = await runningEvent(['ann', 'ines']);
  const page = await as('org');
  await page.goto('/check-in-scanner');
  await pick(page, ev.title);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Close check-in' }).click();
  await expectToast(page, 'Event closed');
  expect((await ticketStatus(ev.tickets.ann.ticketNumber))?.status).toBe('expired');
  expect((await ticketStatus(ev.tickets.ines.ticketNumber))?.status).toBe('expired');
});

test('the check-in page fits a phone', async ({ as }) => {
  const page = await as('org', { phone: true });
  await page.goto('/check-in-scanner');
  await expect(page.getByLabel('Or type the code on the ticket')).toBeVisible();
  await expectFitsScreen(page);
});
