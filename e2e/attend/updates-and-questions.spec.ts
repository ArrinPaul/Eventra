import { expect, expectFitsScreen, test } from '../test';
import { giveTicket, makeEvent } from './helpers';

test('an organizer publishes an update, and the attendee reads it on the event page', async ({ as }) => {
  const event = await makeEvent({ title: 'Updates Test Read', capacity: 10 });
  await giveTicket(event.id, 'ann');
  const organizer = await as('org');
  await organizer.goto(`/events/${event.id}/updates`);
  const publish = organizer.getByRole('button', { name: 'Publish', exact: true });
  await expect(publish).toBeDisabled(); // nothing written yet
  await organizer.getByLabel('Title').fill('Doors open at 18:30');
  await organizer.getByLabel('Text', { exact: true }).fill('Come to the side door, it is open.');
  await publish.click();
  await expect(organizer.getByText('Update is on the event page').first()).toBeVisible();

  const guest = await as('ann');
  await guest.goto(`/events/${event.id}`);
  await expect(guest.getByRole('heading', { name: 'News from the organizer' })).toBeVisible();
  await expect(guest.getByRole('heading', { name: 'Doors open at 18:30' })).toBeVisible();
  await expect(guest.getByText('Come to the side door, it is open.').first()).toBeVisible();

  // The person who is not in charge does not get the tool page.
  await expect(guest.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0);
  await guest.goto(`/events/${event.id}/updates`);
  await expect(guest.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0);
  await expect(guest.getByText('Doors open at 18:30')).toHaveCount(0);
});

test('an attendee asks a question, and it stays after a reload', async ({ as }) => {
  const event = await makeEvent({ title: 'Questions Test Ask', capacity: 10 });
  const page = await as('ann');
  await page.goto(`/events/${event.id}#discussion`);
  await page.getByRole('textbox', { name: 'Your message' }).fill('Is there parking near the hall?');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByText('Is there parking near the hall?').first()).toBeVisible();
  await expect(page.getByText('Question', { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Is there parking near the hall?').first()).toBeVisible();
});

test('an empty message is not posted, and a visitor can read but not post', async ({ as }) => {
  const event = await makeEvent({ title: 'Questions Test Empty', capacity: 10 });
  const page = await as('ann');
  await page.goto(`/events/${event.id}#discussion`);
  await expect(page.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();

  const visitor = await as(null);
  await visitor.goto(`/events/${event.id}#discussion`);
  await expect(visitor.getByRole('textbox', { name: 'Your message' })).toHaveCount(0);
});

test('a person can mark a question helpful once; the count goes up by one', async ({ as }) => {
  const event = await makeEvent({ title: 'Questions Test Upvote', capacity: 10 });
  const asker = await as('ann');
  await asker.goto(`/events/${event.id}#discussion`);
  await asker.getByRole('textbox', { name: 'Your message' }).fill('Will there be a recording?');
  await asker.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(asker.getByText('Will there be a recording?').first()).toBeVisible();

  const voter = await as('vol');
  await voter.goto(`/events/${event.id}#discussion`);
  const helpful = voter.getByText('Will there be a recording?').locator('..').getByRole('button', { name: /Helpful|\d+/ });
  await helpful.click();
  await expect(voter.getByText('Will there be a recording?').locator('..').getByRole('button', { name: '1' })).toBeDisabled();

  // Coming back must not allow a second vote from the same person.
  await voter.reload();
  const again = voter.getByText('Will there be a recording?').locator('..').getByRole('button', { name: /Helpful|\d+/ });
  await expect(again).toBeDisabled();
  await expect(voter.getByText('Will there be a recording?').locator('..').getByRole('button', { name: '1' })).toBeVisible();
});

test('the organizer marks a question answered, and the asker sees it', async ({ as }) => {
  const event = await makeEvent({ title: 'Questions Test Answer', capacity: 10 });
  const asker = await as('ann');
  await asker.goto(`/events/${event.id}#discussion`);
  await asker.getByRole('textbox', { name: 'Your message' }).fill('Is food included?');
  await asker.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(asker.getByText('Is food included?').first()).toBeVisible();

  const organizer = await as('org');
  await organizer.goto(`/events/${event.id}#discussion`);
  await organizer.getByRole('button', { name: 'Mark as answered' }).click();
  await asker.reload();
  await expect(asker.getByText('Answered', { exact: true }).first()).toBeVisible();
});

test('an attendee reports a problem, and the organizer sees it', async ({ as }) => {
  const event = await makeEvent({ title: 'Problems Test Report', capacity: 10 });
  const page = await as('ann');
  await page.goto(`/events/${event.id}`);
  await page.getByRole('link', { name: 'Tell the organizer' }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${event.id}/issues`));

  const send = page.getByRole('button', { name: 'Send', exact: true });
  await expect(send).toBeDisabled(); // nothing filled in yet
  await page.getByLabel('What is it about?').click();
  await page.getByRole('option', { name: 'Something at the event' }).click();
  await page.getByLabel('In a few words').fill('Projector is not working');
  await page.getByLabel('What happened?').fill('The projector in the main hall has no picture since 18:00.');
  await send.click();
  await expect(page.getByText('Sent', { exact: true }).first()).toBeVisible();

  const organizer = await as('org');
  await organizer.goto(`/events/${event.id}/issues`);
  await expect(organizer.getByText('Projector is not working').first()).toBeVisible();

  // The guest does not get the list of reports.
  await page.goto(`/events/${event.id}/issues`);
  await expect(page.getByText('Projector is not working')).toHaveCount(0);
});

test('the problem form fits a phone', async ({ as }) => {
  const event = await makeEvent({ title: 'Problems Test Phone', capacity: 10 });
  const page = await as('ann', { phone: true });
  await page.goto(`/events/${event.id}/issues`);
  await expect(page.getByLabel('What happened?')).toBeVisible();
  await expectFitsScreen(page);
});
