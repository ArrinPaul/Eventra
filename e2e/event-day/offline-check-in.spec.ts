import { expect, expectToast, test } from '../test';
import { runningEvent, ticketStatus } from './fixtures';

test('a guest checked in offline is saved exactly once when the device is back online', async ({ as }) => {
  const ev = await runningEvent(['ann', 'ines']);
  const page = await as('vol');
  await page.goto('/check-in-scanner');
  await page.getByRole('combobox', { name: 'Event', exact: true }).click();
  await page.getByRole('option', { name: ev.title, exact: true }).click();

  await page.getByRole('button', { name: 'Save the list', exact: true }).click();
  await expectToast(page, 'List downloaded');

  await page.context().setOffline(true);
  await expect(page.getByText('No internet. Tickets are checked against the list on this device.').first()).toBeVisible();

  await page.getByLabel('Or type the code on the ticket').fill(ev.tickets.ann.entryCode);
  await page.getByRole('button', { name: 'Check in', exact: true }).click();
  await expect(page.getByRole('alert').filter({ has: page.getByText(/^(Come in|Stop)$/) })).toContainText('Ana Duarte');
  await expect(page.getByText('1 check-ins are waiting to be sent.').first()).toBeVisible();
  expect((await ticketStatus(ev.tickets.ann.ticketNumber))?.status).toBe('confirmed');

  await page.getByRole('button', { name: 'Close', exact: true }).first().click();
  await page.context().setOffline(false);
  await expectToast(page, 'Offline check-ins saved');
  await expect(page.getByText('1 check-ins are waiting to be sent.')).toHaveCount(0);

  const row = await ticketStatus(ev.tickets.ann.ticketNumber);
  expect(row?.status).toBe('checked-in');
  expect(row?.verified_by).toBe('vol');

  // Going offline and online again must not send the same scan a second time.
  await page.reload();
  await page.getByRole('combobox', { name: 'Event', exact: true }).click();
  await page.getByRole('option', { name: ev.title, exact: true }).click();
  await expect(page.getByText('waiting to be sent')).toHaveCount(0);
  expect((await ticketStatus(ev.tickets.ann.ticketNumber))?.status).toBe('checked-in');
});
