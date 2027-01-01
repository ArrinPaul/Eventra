import { expect, expectFitsScreen, test } from '../test';
import { card, giveTicket, makeEvent, registeredCount } from './helpers';

test('a person cancels a ticket and the seat is free again', async ({ as }) => {
  const event = await makeEvent({ title: 'Cancel Test Free Seat', capacity: 10, registered: 1 });
  await giveTicket(event.id, 'ann');
  const page = await as('ann');
  await page.goto('/tickets');
  await expect(page.getByRole('heading', { name: 'Cancel Test Free Seat' })).toBeVisible();

  await card(page, 'Cancel Test Free Seat').getByRole('button', { name: 'Cancel ticket' }).click();
  await expect(page.getByText('Cancel your ticket for Cancel Test Free Seat?').first()).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel ticket' }).click();
  await expect(page.getByText('Ticket cancelled').first()).toBeVisible();
  expect(await registeredCount(event.id)).toBe(0);

  // After a reload the ticket is under Past, marked Cancelled, and nothing is left to cancel.
  await page.reload();
  await page.getByRole('tab', { name: /Past/ }).click();
  await expect(page.getByText('Cancelled', { exact: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: /Upcoming/ }).click();
  await expect(card(page, 'Cancel Test Free Seat').getByRole('button', { name: 'Cancel ticket' })).toHaveCount(0);

  // The seat shows as free to someone else.
  const other = await as('noor');
  await other.goto(`/events/${event.id}`);
  await expect(other.getByText('10 of 10 seats left').first()).toBeVisible();
});

test('keeping the ticket in the dialog cancels nothing', async ({ as }) => {
  const event = await makeEvent({ title: 'Cancel Test Keep It', capacity: 10, registered: 1 });
  await giveTicket(event.id, 'ann');
  const page = await as('ann');
  await page.goto('/tickets');
  await card(page, 'Cancel Test Keep It').getByRole('button', { name: 'Cancel ticket' }).click();
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(card(page, 'Cancel Test Keep It').getByRole('button', { name: 'Cancel ticket' })).toBeVisible();
  expect(await registeredCount(event.id)).toBe(1);
});

test('a ticket that was already cancelled cannot be cancelled again from an old tab', async ({ as }) => {
  const event = await makeEvent({ title: 'Cancel Test Twice', capacity: 10, registered: 1 });
  await giveTicket(event.id, 'ann');
  const first = await as('ann');
  const old = await as('ann');
  await first.goto('/tickets');
  await old.goto('/tickets');
  await card(first, 'Cancel Test Twice').getByRole('button', { name: 'Cancel ticket' }).click();
  await first.getByRole('alertdialog').getByRole('button', { name: 'Cancel ticket' }).click();
  await expect(first.getByText('Ticket cancelled').first()).toBeVisible();

  await card(old, 'Cancel Test Twice').getByRole('button', { name: 'Cancel ticket' }).click();
  await old.getByRole('alertdialog').getByRole('button', { name: 'Cancel ticket' }).click();
  await expect(old.getByText('The ticket was not cancelled').first()).toBeVisible();
  expect(await registeredCount(event.id)).toBe(0);
});

test('the cancel dialog fits a phone', async ({ as }) => {
  const event = await makeEvent({ title: 'Cancel Test Phone', capacity: 10, registered: 1 });
  await giveTicket(event.id, 'ann');
  const page = await as('ann', { phone: true });
  await page.goto('/tickets');
  await card(page, 'Cancel Test Phone').getByRole('button', { name: 'Cancel ticket' }).click();
  await expect(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
  await expectFitsScreen(page);
});
