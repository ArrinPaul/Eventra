import { eventId } from '../seed';
import { emailOf } from '../people';
import { expect, expectFitsScreen, latestEmail, test } from '../test';
import { card, makeEvent, registeredCount } from './helpers';

test('a person registers: the seat count goes down, the ticket appears and the email arrives', async ({ as }) => {
  const event = await makeEvent({ title: 'Register Test Normal', capacity: 10 });
  const page = await as('ann');
  await page.goto(`/events/${event.id}`);
  await expect(page.getByText('10 of 10 seats left').first()).toBeVisible();
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(page.getByText('You are registered. We email you the day before.').first()).toBeVisible();
  await expect(page.getByText('9 of 10 seats left').first()).toBeVisible();
  expect(await registeredCount(event.id)).toBe(1);

  // It stays after a reload, and the button now leads to the ticket.
  await page.reload();
  await expect(page.getByRole('link', { name: 'Show your ticket' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Register', exact: true })).toHaveCount(0);

  // The ticket is on /tickets with a number, and the confirmation email has that number.
  await page.goto('/tickets');
  const ticketNumber = (await card(page, 'Register Test Normal').getByText(/TKT-[0-9A-F]{8}/).first().textContent())!.match(/TKT-[0-9A-F]{8}/)![0];
  const mail = await latestEmail(emailOf('ann'), /Register Test Normal/);
  expect(mail.html).toContain(ticketNumber);
});

test('a second registration for the same event is refused', async ({ as }) => {
  const event = await makeEvent({ title: 'Register Test Twice', capacity: 10 });
  const first = await as('ann');
  const second = await as('ann'); // an old tab that still shows the Register button
  await first.goto(`/events/${event.id}`);
  await second.goto(`/events/${event.id}`);
  await first.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(first.getByText('You are registered. We email you the day before.').first()).toBeVisible();

  await second.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(second.getByText('Already registered').first()).toBeVisible();
  expect(await registeredCount(event.id)).toBe(1);
});

test('a visitor who presses Register is sent to log in', async ({ as }) => {
  const event = await makeEvent({ title: 'Register Test Visitor', capacity: 10 });
  const page = await as(null);
  await page.goto(`/events/${event.id}`);
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await registeredCount(event.id)).toBe(0);
});

test('a finished event cannot be registered for', async ({ as }) => {
  const page = await as('noor'); // noor has no ticket for it, so a Register button would show if it were allowed
  await page.goto(`/events/${eventId(6)}`);
  await expect(page.getByRole('button', { name: 'Registration is closed' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Register', exact: true })).toHaveCount(0);
});

test('a draft event cannot be registered for', async ({ as }) => {
  const page = await as('noor');
  await page.goto(`/events/${eventId(7)}`);
  // A draft is either not shown at all, or shown with the registration closed. Either way no Register button works.
  await expect(page.getByRole('button', { name: 'Register', exact: true })).toHaveCount(0);
});

test('the registration screen fits a phone', async ({ as }) => {
  const event = await makeEvent({ title: 'Register Test Phone', capacity: 10 });
  const page = await as('ann', { phone: true });
  await page.goto(`/events/${event.id}`);
  await expect(page.getByRole('button', { name: 'Register', exact: true })).toBeVisible();
  await expectFitsScreen(page);
});
