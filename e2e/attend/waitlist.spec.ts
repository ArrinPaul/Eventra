import { eventId, sql } from '../seed';
import { expect, expectFitsScreen, test } from '../test';
import { card, giveTicket, makeEvent, registeredCount } from './helpers';

/** Puts a person in the line for an event, as the waitlist would have left them. */
async function queue(eventId: string, userId: string, position: number, status = 'waiting', expiresAt: Date | null = null) {
  await sql`insert into waitlist (event_id, user_id, position, status, expires_at) values (${eventId}, ${userId}, ${position}, ${status}, ${expiresAt})`;
}

/** A full event with room in the line: one seat, taken by vol. */
async function fullEvent(title: string, waitlist = true) {
  const event = await makeEvent({ title, capacity: 1, registered: 1, waitlist });
  await giveTicket(event.id, 'vol');
  return event;
}

test('a full event lets a person join the waitlist', async ({ as }) => {
  const event = await fullEvent('Waitlist Test Join');
  const page = await as('ann');
  await page.goto(`/events/${event.id}`);
  await expect(page.getByText('Full', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(page.getByText('You are on the waitlist').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'You are on the waitlist' })).toBeDisabled();
  expect(await registeredCount(event.id)).toBe(1); // joining does not take a seat
});

test('after a reload the page still knows the person is on the waitlist', async ({ as }) => {
  const event = await fullEvent('Waitlist Test Reload');
  const page = await as('ann');
  await page.goto(`/events/${event.id}`);
  await page.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(page.getByRole('button', { name: 'You are on the waitlist' })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('button', { name: 'You are on the waitlist' })).toBeDisabled();
});

test('a person can leave the waitlist', async ({ as }) => {
  const event = await fullEvent('Waitlist Test Leave');
  const page = await as('ann');
  await page.goto(`/events/${event.id}`);
  await page.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(page.getByText('You are on the waitlist').first()).toBeVisible();
  await page.getByRole('button', { name: /leave the waitlist/i }).click();
  await expect(page.getByRole('button', { name: 'Join the waitlist' })).toBeVisible();
});

test('a full event without a waitlist says Full and cannot be joined', async ({ as }) => {
  const event = await fullEvent('Waitlist Test No Line', false);
  const page = await as('ann');
  await page.goto(`/events/${event.id}`);
  await expect(page.getByRole('button', { name: 'Full', exact: true })).toBeDisabled();
});

test('a visitor who presses Join the waitlist is sent to log in', async ({ as }) => {
  const event = await fullEvent('Waitlist Test Visitor');
  const page = await as(null);
  await page.goto(`/events/${event.id}`);
  await page.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(page).toHaveURL(/\/login/);
});

test('a cancelled seat is offered to the first person in line, and only to them', async ({ as }) => {
  const event = await makeEvent({ title: 'Waitlist Test Offer', capacity: 1, registered: 1, waitlist: true });
  await giveTicket(event.id, 'leo');
  await queue(event.id, 'noor', 1);
  await queue(event.id, 'ann', 2);

  const leo = await as('leo');
  await leo.goto('/tickets');
  await card(leo, 'Waitlist Test Offer').getByRole('button', { name: 'Cancel ticket' }).click();
  await leo.getByRole('alertdialog').getByRole('button', { name: 'Cancel ticket' }).click();
  await expect(leo.getByText('Ticket cancelled').first()).toBeVisible();

  const noor = await as('noor');
  await noor.goto(`/events/${event.id}/claim-spot`);
  await expect(noor.getByRole('button', { name: 'Take the seat' })).toBeEnabled();

  const ann = await as('ann');
  await ann.goto(`/events/${event.id}/claim-spot`);
  await expect(ann.getByText('No seat is held for you').first()).toBeVisible();
});

test('the person offered the seat takes it', async ({ as }) => {
  const event = await makeEvent({ title: 'Waitlist Test Take', capacity: 1, registered: 0, waitlist: true });
  await queue(event.id, 'noor', 1, 'reserved', new Date(Date.now() + 3_600_000));
  const page = await as('noor');
  await page.goto(`/events/${event.id}/claim-spot`);
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByRole('button', { name: 'Take the seat' }).click();
  await expect(page).toHaveURL(new RegExp(`/tickets\\?event=${event.id}`));
  await expect(page.getByRole('heading', { name: 'Waitlist Test Take' })).toBeVisible();
  expect(await registeredCount(event.id)).toBe(1);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Waitlist Test Take' })).toBeVisible();
});

test('an offer that ran out is gone, and the next person in line gets it', async ({ as }) => {
  const event = await makeEvent({ title: 'Waitlist Test Expired', capacity: 1, registered: 0, waitlist: true });
  await queue(event.id, 'noor', 1, 'reserved', new Date(Date.now() - 60_000));
  await queue(event.id, 'ann', 2);

  const noor = await as('noor');
  await noor.goto(`/events/${event.id}/claim-spot`);
  await expect(noor.getByText('No seat is held for you').first()).toBeVisible();
  await expect(noor.getByRole('button', { name: 'Take the seat' })).toHaveCount(0);

  const ann = await as('ann');
  await ann.goto(`/events/${event.id}/claim-spot`);
  await expect(ann.getByRole('button', { name: 'Take the seat' })).toBeEnabled();
});

test('a visitor on the claim page is sent to log in', async ({ as }) => {
  const page = await as(null);
  await page.goto(`/events/${eventId(1)}/claim-spot`);
  await expect(page).toHaveURL(/\/login/);
});

test('the claim page fits a phone', async ({ as }) => {
  const event = await makeEvent({ title: 'Waitlist Test Phone', capacity: 1, registered: 0, waitlist: true });
  await queue(event.id, 'noor', 1, 'reserved', new Date(Date.now() + 3_600_000));
  const page = await as('noor', { phone: true });
  await page.goto(`/events/${event.id}/claim-spot`);
  await expect(page.getByRole('button', { name: 'Take the seat' })).toBeVisible();
  await expectFitsScreen(page);
});
