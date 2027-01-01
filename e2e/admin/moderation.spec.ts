import type { Locator, Page } from '@playwright/test';
import { eventId } from '../seed';
import { expect, expectFitsScreen, expectToast, test } from '../test';

test('the moderation list shows events by status', async ({ as }) => {
  const page = await as('admin');
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Events', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Open Source Meetup' })).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Which events' }).click();
  await page.getByRole('option', { name: 'Draft', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Alumni Career Fair' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Riverside Jazz Evening' })).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Which events' }).click();
  await page.getByRole('option', { name: 'Happening now', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Open Source Meetup' })).toBeVisible();

  await page.getByRole('combobox', { name: 'Which events' }).click();
  await page.getByRole('option', { name: 'All events', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Alumni Career Fair' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Climate Data Panel' })).toBeVisible();
});

/** Opens the report form with the button, writes a text and sends it. */
async function report(page: Page, button: Locator, text: string) {
  await button.click();
  const send = page.getByRole('button', { name: 'Send report' });
  await expect(send).toBeDisabled();
  await page.getByLabel('What is wrong?').fill(text);
  await send.click();
  await expectToast(page, 'Thank you, we will look at it');
}

test('reported posts, events and people reach the admin, who closes them or deletes the post', async ({ as }) => {
  const author = await as('ines');
  await author.goto('/feed');
  await author.getByPlaceholder('Share something').fill('Cheap watches, write to me');
  await author.getByRole('button', { name: 'Post', exact: true }).click();
  const own = author.getByRole('article').filter({ hasText: 'Cheap watches' });
  await expect(own).toBeVisible();
  await expect(own.getByRole('button', { name: 'Report' })).toHaveCount(0);

  const person = await as('ann');
  await person.goto('/feed');
  await report(person, person.getByRole('article').filter({ hasText: 'Cheap watches' }).getByRole('button', { name: 'Report' }), 'This is spam');
  await person.goto(`/events/${eventId(2)}`);
  await report(person, person.getByRole('button', { name: 'report it to Eventra' }), 'The place does not exist');
  await person.goto('/profile/sam');
  await report(person, person.getByRole('button', { name: 'Report', exact: true }), 'Keeps sending spam');

  const admin = await as('admin');
  const open = async () => {
    await admin.goto('/admin');
    await admin.getByRole('tab', { name: 'Reports', exact: true }).click();
  };
  const row = (text: string) => admin.getByRole('listitem').filter({ hasText: text });
  await open();
  await expect(row('This is spam').getByRole('link', { name: 'Cheap watches, write to me' })).toBeVisible();
  await expect(row('The place does not exist').getByRole('link', { name: 'Student Design Showcase' })).toHaveAttribute('href', `/events/${eventId(2)}`);

  await row('This is spam').getByRole('button', { name: 'Delete post' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expectToast(admin, 'The post is deleted');
  await expect(row('This is spam')).toHaveCount(0);
  for (const text of ['The place does not exist', 'Keeps sending spam']) {
    await row(text).getByRole('button', { name: 'Close report' }).click();
    await expect(row(text)).toHaveCount(0);
  }
  await open();
  await expect(admin.getByText('No open reports').first()).toBeVisible();
  await person.goto('/feed');
  await expect(person.getByText('Cheap watches')).toHaveCount(0);
});

test('the moderation list fits a phone', async ({ as }) => {
  const page = await as('admin', { phone: true });
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Events', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Which events' })).toBeVisible();
  await expectFitsScreen(page);
});
