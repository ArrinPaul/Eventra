import { expect, expectFitsScreen, expectToast, latestEmail, test } from '../test';
import { emailOf } from '../people';
import { eventId } from './fixtures';

const updatesUrl = `/events/${eventId(3)}/updates`;
const fill = async (page: import('@playwright/test').Page, title: string, content: string) => {
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Text', { exact: true }).fill(content);
};

test('the organizer publishes an update and emails it, and the attendee gets it by email', async ({ as }) => {
  const title = `Room change ${Date.now()}`;
  const content = 'The workshop moves to Room 9 on the first floor.';
  const organizer = await as('org');
  await organizer.goto(updatesUrl);
  await fill(organizer, title, content);
  const email = organizer.getByRole('checkbox', { name: 'Also email everyone who registered' });
  await email.check();
  await organizer.getByRole('button', { name: 'Publish and email', exact: true }).click();
  await expectToast(organizer, 'Update sent by email');
  await expect(organizer.getByText(title, { exact: true }).first()).toBeVisible();
  await expect(organizer.getByText(/emailed/).first()).toBeVisible();

  const mail = await latestEmail(emailOf('ann'), /News about Campus Hackathon/);
  expect(mail.html).toContain(content);
});

test('an attendee sees the update in their notifications', async ({ as }) => {
  const title = `Doors at nine ${Date.now()}`;
  const organizer = await as('org');
  await organizer.goto(updatesUrl);
  await fill(organizer, title, 'Bring your ticket.');
  await organizer.getByRole('checkbox', { name: 'Also email everyone who registered' }).uncheck();
  await organizer.getByRole('button', { name: /^Publish/ }).click();
  await expectToast(organizer, 'Update is on the event page');

  const attendee = await as('noor');
  await attendee.goto('/notifications');
  await expect(attendee.getByText(title).first()).toBeVisible({ timeout: 15_000 });
});

test('an update without email is only on the event page', async ({ as }) => {
  const title = `Just the page ${Date.now()}`;
  const organizer = await as('org');
  await organizer.goto(updatesUrl);
  await fill(organizer, title, 'Coffee is in the foyer.');
  await organizer.getByRole('checkbox', { name: 'Also email everyone who registered' }).uncheck();
  await organizer.getByRole('button', { name: /^Publish/ }).click();
  await expectToast(organizer, 'Update is on the event page');
  await expect(organizer.getByText(title, { exact: true }).first()).toBeVisible();
  await organizer.reload();
  await expect(organizer.getByText(title, { exact: true }).first()).toBeVisible();

  const guest = await as('sam');
  await guest.goto(`/events/${eventId(3)}`);
  await expect(guest.getByText(title).first()).toBeVisible();
});

test('the publish button waits for a title and a text', async ({ as }) => {
  const organizer = await as('org');
  await organizer.goto(updatesUrl);
  const publish = organizer.getByRole('button', { name: /^Publish/ });
  await expect(publish).toBeDisabled();
  await organizer.getByLabel('Title', { exact: true }).fill('Only a title');
  await expect(publish).toBeDisabled();
});

test('the organizer can delete an update', async ({ as }) => {
  const title = `Delete me ${Date.now()}`;
  const organizer = await as('org');
  await organizer.goto(updatesUrl);
  await fill(organizer, title, 'This one is a mistake.');
  await organizer.getByRole('checkbox', { name: 'Also email everyone who registered' }).uncheck();
  await organizer.getByRole('button', { name: /^Publish/ }).click();
  await expectToast(organizer, 'Update is on the event page');
  const row = organizer.getByRole('listitem').filter({ hasText: title });
  await row.getByRole('button', { name: 'Delete', exact: true }).click();
  await organizer.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(organizer.getByText(title, { exact: true })).toHaveCount(0);
});

test('an attendee cannot publish updates', async ({ as }) => {
  const page = await as('ann');
  await page.goto(updatesUrl);
  await expect(page.getByLabel('Text', { exact: true })).toHaveCount(0);
});

test('the updates page fits a phone', async ({ as }) => {
  const page = await as('org', { phone: true });
  await page.goto(updatesUrl);
  await expect(page.getByLabel('Title', { exact: true })).toBeVisible();
  await expectFitsScreen(page);
});
