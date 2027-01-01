import type { Page } from '@playwright/test';
import { addDays, format } from 'date-fns';
import { expect, expectFitsScreen, expectToast, test } from '../test';

// Ann and Ines are connected in the sample data, so Ann can ask Ines for a meeting.
const list = (page: Page) => page.getByRole('tab', { name: /Meetings/ });
const meetingRow = (page: Page, title: string) => page.getByRole('listitem').filter({ hasText: title });

async function requestMeeting(page: Page, o: { title: string; day: number; time: string; minutes?: '15' | '30'; place: string }) {
  await page.goto('/networking');
  await page.getByRole('tab', { name: /Connections/ }).click();
  await page.locator('li').filter({ has: page.getByRole('link', { name: 'Ines Kaya', exact: true }) }).getByRole('button', { name: 'Meet', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Meet Ines Kaya' });
  await dialog.getByLabel('What about?').fill(o.title);
  await dialog.getByLabel('Date').fill(format(addDays(new Date(), o.day), 'yyyy-MM-dd'));
  await dialog.getByLabel('Time').fill(o.time);
  if (o.minutes === '30') {
    await dialog.getByRole('combobox', { name: 'How long?' }).click();
    await page.getByRole('option', { name: '30 minutes' }).click();
  }
  await dialog.getByLabel('Where?').fill(o.place);
  await dialog.getByRole('button', { name: 'Send request', exact: true }).click();
}

test('a connection is asked for a meeting and the request shows as waiting', async ({ as }) => {
  const page = await as('ann');
  await requestMeeting(page, { title: 'Design critique', day: 5, time: '14:00', minutes: '30', place: 'Cafe Aurora' });
  await expectToast(page, 'Request sent');
  await page.goto('/networking');
  await list(page).click();
  await expect(meetingRow(page, 'Design critique').getByText('Waiting for an answer')).toBeVisible();
  await page.reload();
  await list(page).click();
  await expect(meetingRow(page, 'Design critique')).toContainText('With Ines Kaya, 30 minutes, Cafe Aurora');
});

test('a meeting request with no place is not sent', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/networking');
  await page.getByRole('tab', { name: /Connections/ }).click();
  await page.locator('li').filter({ has: page.getByRole('link', { name: 'Ines Kaya', exact: true }) }).getByRole('button', { name: 'Meet', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Meet Ines Kaya' });
  await dialog.getByLabel('What about?').fill('No place yet');
  await dialog.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.goto('/networking');
  await list(page).click();
  await expect(meetingRow(page, 'No place yet')).toHaveCount(0);
});

test('the other person accepts and both see it confirmed', async ({ as }) => {
  const ines = await as('ines');
  await ines.goto('/networking');
  await ines.getByRole('tab', { name: /Meetings/ }).click();
  await meetingRow(ines, 'Design critique').getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(meetingRow(ines, 'Design critique').getByText('Confirmed')).toBeVisible();
  await ines.reload();
  await ines.getByRole('tab', { name: /Meetings/ }).click();
  await expect(meetingRow(ines, 'Design critique').getByText('Confirmed')).toBeVisible();

  const ann = await as('ann');
  await ann.goto('/networking');
  await list(ann).click();
  await expect(meetingRow(ann, 'Design critique').getByText('Confirmed')).toBeVisible();
});

test('a meeting can be refused', async ({ as }) => {
  const ann = await as('ann');
  await requestMeeting(ann, { title: 'Quick sync', day: 6, time: '10:00', place: 'https://meet.example.com/sync' });
  const ines = await as('ines');
  await ines.goto('/networking');
  await ines.getByRole('tab', { name: /Meetings/ }).click();
  await meetingRow(ines, 'Quick sync').getByRole('button', { name: 'Decline', exact: true }).click();
  await ines.reload();
  await ines.getByRole('tab', { name: /Meetings/ }).click();
  await expect(meetingRow(ines, 'Quick sync')).toHaveCount(0);
  await ann.reload();
  await list(ann).click();
  await expect(meetingRow(ann, 'Quick sync')).toHaveCount(0);
});

test('a meeting can be cancelled by the person who asked', async ({ as }) => {
  const ann = await as('ann');
  await ann.goto('/networking');
  await list(ann).click();
  await meetingRow(ann, 'Design critique').getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(meetingRow(ann, 'Design critique')).toHaveCount(0);
  await ann.reload();
  await list(ann).click();
  await expect(meetingRow(ann, 'Design critique')).toHaveCount(0);
  const ines = await as('ines');
  await ines.goto('/networking');
  await ines.getByRole('tab', { name: /Meetings/ }).click();
  await expect(meetingRow(ines, 'Design critique')).toHaveCount(0);
});

test('a second meeting at the same time is refused', async ({ as }) => {
  const page = await as('ann');
  await requestMeeting(page, { title: 'First slot', day: 7, time: '11:00', place: 'Library' });
  await expectToast(page, 'Request sent');
  await requestMeeting(page, { title: 'Clashing slot', day: 7, time: '11:00', place: 'Library' });
  await expectToast(page, 'One of you already has a meeting at this time');
  await page.goto('/networking');
  await list(page).click();
  await expect(meetingRow(page, 'Clashing slot')).toHaveCount(0);
});

test('someone who is not connected has no way to ask for a meeting', async ({ as }) => {
  const page = await as('vol');
  await page.goto('/networking');
  await page.getByRole('tab', { name: /Connections/ }).click();
  await expect(page.getByRole('button', { name: 'Meet', exact: true })).toHaveCount(0);
});

test('the meeting request fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/networking');
  await page.getByRole('tab', { name: /Connections/ }).click();
  await page.locator('li').filter({ has: page.getByRole('link', { name: 'Ines Kaya', exact: true }) }).getByRole('button', { name: 'Meet', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Meet Ines Kaya' })).toBeVisible();
  await expectFitsScreen(page);
});
