import { eventId } from '../seed';
import { expect, expectFitsScreen, test } from '../test';
import { giveTicket, makeEvent } from './helpers';

const FEEDBACK_URL = (id: string) => `/events/${id}/feedback`;

test('a person who attended sends feedback once, and it is thanked', async ({ as }) => {
  const event = await makeEvent({ title: 'Feedback Test Send', capacity: 10, status: 'completed', daysFromNow: -2 });
  await giveTicket(event.id, 'ines', 'checked-in');
  const page = await as('ines');
  await page.goto(FEEDBACK_URL(event.id));
  await expect(page.getByRole('heading', { name: 'How was Feedback Test Send?' })).toBeVisible();
  await page.getByRole('radiogroup', { name: 'How was it?' }).getByRole('radio', { name: '5 of 5' }).click();
  await page.getByRole('radiogroup', { name: 'Venue' }).getByRole('radio', { name: '4 of 5' }).click();
  await page.getByLabel('Anything else?').fill('Good pace and clear slides.');
  await page.getByRole('button', { name: 'Send feedback' }).click();
  await expect(page.getByText('Thank you', { exact: true }).first()).toBeVisible();
});

test('feedback with no rating is not sent', async ({ as }) => {
  const event = await makeEvent({ title: 'Feedback Test No Rating', capacity: 10, status: 'completed', daysFromNow: -2 });
  await giveTicket(event.id, 'ines', 'checked-in');
  const page = await as('ines');
  await page.goto(FEEDBACK_URL(event.id));
  await page.getByLabel('Anything else?').fill('Forgot the stars');
  await page.getByRole('button', { name: 'Send feedback' }).click();
  await expect(page.getByText('One answer is missing').first()).toBeVisible();
  await expect(page.getByText('Thank you', { exact: true })).toHaveCount(0);
});

test('only someone who attended can send feedback, and the sample who already sent cannot send it again', async ({ as }) => {
  // ann checked in at the finished Climate Data Panel and already sent feedback there.
  const again = await as('ann');
  await again.goto(FEEDBACK_URL(eventId(6)));
  await again.getByRole('radiogroup', { name: 'How was it?' }).getByRole('radio', { name: '3 of 5' }).click();
  await again.getByRole('button', { name: 'Send feedback' }).click();
  await expect(again.getByText('You have already submitted feedback for this event.').first()).toBeVisible();

  // noor has no ticket for it.
  const outsider = await as('noor');
  await outsider.goto(FEEDBACK_URL(eventId(6)));
  await outsider.getByRole('radiogroup', { name: 'How was it?' }).getByRole('radio', { name: '3 of 5' }).click();
  await outsider.getByRole('button', { name: 'Send feedback' }).click();
  await expect(outsider.getByText('You can only leave feedback for events you have attended.').first()).toBeVisible();

  // sam's ticket expired, so sam did not attend either.
  const expired = await as('sam');
  await expired.goto(FEEDBACK_URL(eventId(6)));
  await expired.getByRole('radiogroup', { name: 'How was it?' }).getByRole('radio', { name: '3 of 5' }).click();
  await expired.getByRole('button', { name: 'Send feedback' }).click();
  await expect(expired.getByText('You can only leave feedback for events you have attended.').first()).toBeVisible();
});

test('the organizer sees the answer but never the name of who wrote it', async ({ as }) => {
  const event = await makeEvent({ title: 'Feedback Test Anonymous', capacity: 10, status: 'completed', daysFromNow: -2 });
  await giveTicket(event.id, 'ines', 'checked-in');
  const guest = await as('ines');
  await guest.goto(FEEDBACK_URL(event.id));
  await guest.getByRole('radiogroup', { name: 'How was it?' }).getByRole('radio', { name: '2 of 5' }).click();
  await guest.getByLabel('Anything else?').fill('The room was far too cold');
  await guest.getByRole('button', { name: 'Send feedback' }).click();
  await expect(guest.getByText('Thank you', { exact: true }).first()).toBeVisible();

  const organizer = await as('org');
  await organizer.goto(`/organizer/feedback/${event.id}`);
  await expect(organizer.getByText('The room was far too cold').first()).toBeVisible();
  await expect(organizer.getByText('Ines Kaya')).toHaveCount(0);
  await expect(organizer.getByText('ines@example.com')).toHaveCount(0);
});

test('the old feedback address leads to the feedback form', async ({ as }) => {
  const page = await as('ann');
  await page.goto(`/feedback/${eventId(6)}`);
  await expect(page).toHaveURL(new RegExp(`/events/${eventId(6)}/feedback`));
});

test('a visitor is sent to log in to give feedback', async ({ as }) => {
  const page = await as(null);
  await page.goto(FEEDBACK_URL(eventId(6)));
  await expect(page).toHaveURL(/\/login/);
});

test('the feedback form fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto(FEEDBACK_URL(eventId(6)));
  await expect(page.getByRole('heading', { name: 'How was Climate Data Panel?' })).toBeVisible();
  await expectFitsScreen(page);
});
