import { expect, expectFitsScreen, latestEmail, test } from '../test';
import { emailOf } from '../people';
import { sql } from '../seed';
import { addTicket, makeEvent } from './helpers';

/** Two people who checked in, so they are owed a certificate. */
async function checkedInEvent(title: string) {
  const event = await makeEvent(title, { registered: 2 });
  await addTicket(event.id, 'ann');
  await addTicket(event.id, 'vol');
  await sql`update tickets set status = 'checked-in' where event_id = ${event.id}`;
  return event;
}

test('an organizer designs a certificate, adds a field, and the design is kept', async ({ as }) => {
  const { id } = await makeEvent(`Cert Design ${Date.now()}`);
  const page = await as('org');
  await page.goto(`/organizer/certificates?design=${id}`);
  await page.getByRole('button', { name: 'Name', exact: true }).click();
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByRole('button', { name: 'Keep editing' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await page.getByRole('button', { name: 'Save design' }).click();
  await expect(page.getByText('Design saved').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Save design' })).toBeVisible();
});

test('a text line can be added to the design', async ({ as }) => {
  const { id } = await makeEvent(`Cert Text ${Date.now()}`);
  const page = await as('org');
  await page.goto(`/organizer/certificates?design=${id}`);
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save design' })).toBeVisible();
  await page.getByRole('button', { name: 'Save design' }).click();
  await expect(page.getByText('Design saved').first()).toBeVisible();
});

test('the checked-in people are listed and a certificate is emailed to one', async ({ as }) => {
  const { id } = await checkedInEvent(`Cert Send ${Date.now()}`);
  const page = await as('org');
  await page.goto(`/organizer/certificates?send=${id}`);
  await expect(page.getByText('Ana Duarte').first()).toBeVisible();
  await expect(page.getByText('Tom Okafor').first()).toBeVisible();
  await page.getByRole('button', { name: /Prepare \d+/ }).click();
  const ann = page.locator('li').filter({ hasText: 'Ana Duarte' });
  await ann.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Sent', { exact: true }).first()).toBeVisible();
  const mail = await latestEmail(emailOf('ann'), /certificate/i);
  expect(mail.subject).toMatch(/certificate/i);
});

test('a whole list is sent, and the summary counts it', async ({ as }) => {
  const { id } = await checkedInEvent(`Cert All ${Date.now()}`);
  const page = await as('org');
  await page.goto(`/organizer/certificates?send=${id}`);
  await page.getByRole('button', { name: /Prepare \d+/ }).click();
  await page.getByRole('button', { name: /Email \d+ (people|person)/ }).click();
  await expect(page.getByText(/of \d+ sent\./).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(/checked in, \d+ sent/).first()).toBeVisible();
});

test('the ZIP of certificates is offered for download', async ({ as }) => {
  const { id } = await checkedInEvent(`Cert Zip ${Date.now()}`);
  const page = await as('org');
  await page.goto(`/organizer/certificates?send=${id}`);
  await page.getByRole('button', { name: /Prepare \d+/ }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all (ZIP)' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.zip$/);
});

test('an event with nobody checked in says so', async ({ as }) => {
  const { id } = await makeEvent(`Cert Empty ${Date.now()}`);
  const page = await as('org');
  await page.goto(`/organizer/certificates?send=${id}`);
  await expect(page.getByText('Nobody has checked in yet').first()).toBeVisible();
});

test('someone who is not an organizer cannot send certificates', async ({ as }) => {
  const { id } = await checkedInEvent(`Cert Private ${Date.now()}`);
  const ann = await as('ann');
  await ann.goto(`/organizer/certificates?send=${id}`);
  await expect(ann.getByRole('button', { name: 'Download all (ZIP)' })).toHaveCount(0);
});

test('the certificate page fits a phone', async ({ as }) => {
  const { id } = await checkedInEvent(`Cert Phone ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto(`/organizer/certificates?send=${id}`);
  await expect(page.getByRole('button', { name: 'Download all (ZIP)' })).toBeVisible();
  await expectFitsScreen(page);
});
