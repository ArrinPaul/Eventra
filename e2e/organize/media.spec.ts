import { expect, expectFitsScreen, test } from '../test';
import { sql } from '../seed';
import { makeEvent } from './helpers';

/** A photo a guest would have sent, waiting for the organizer. Storage is not set up in tests, so the row is written directly. */
async function pendingPhoto(eventId: string, author: string, caption: string) {
  const [row] = await sql<{ id: string }[]>`insert into event_media (event_id, author_id, url, storage_id, caption)
    values (${eventId}, ${author}, '/grid.svg', ${`qa-${crypto.randomUUID()}`}, ${caption}) returning id`;
  return row.id;
}

test('an organizer sees a guest photo waiting, and approving it removes it from the list', async ({ as }) => {
  const { id } = await makeEvent(`Media Approve ${Date.now()}`);
  const caption = `Stage set up ${Date.now()}`;
  const photo = await pendingPhoto(id, 'ann', caption);
  const page = await as('org');
  await page.goto(`/organizer/media/${id}`);
  await expect(page.getByText(caption).first()).toBeVisible();
  await expect(page.getByText('From Ana Duarte').first()).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Photo is on the event page').first()).toBeVisible();
  await expect(page.getByText(caption)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(caption)).toHaveCount(0);
  const [row] = await sql<{ is_approved: boolean }[]>`select is_approved from event_media where id = ${photo}`;
  expect(row.is_approved).toBe(true);
});

test('turning a photo down removes it and it is not approved', async ({ as }) => {
  const { id } = await makeEvent(`Media Reject ${Date.now()}`);
  const caption = `Blurry shot ${Date.now()}`;
  const photo = await pendingPhoto(id, 'vol', caption);
  const page = await as('org');
  await page.goto(`/organizer/media/${id}`);
  await expect(page.getByText(caption).first()).toBeVisible();
  await page.getByRole('button', { name: 'Turn down' }).click();
  await expect(page.getByText('Photo turned down').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(caption)).toHaveCount(0);
  const [row] = await sql<{ is_approved: boolean }[]>`select is_approved from event_media where id = ${photo}`;
  expect(row.is_approved).toBe(false);
});

test('a guest does not see a photo before it is approved', async ({ as }) => {
  const { id } = await makeEvent(`Media Hidden ${Date.now()}`);
  const caption = `Not yet ${Date.now()}`;
  await pendingPhoto(id, 'vol', caption);
  const visitor = await as(null);
  await visitor.goto(`/organizer/media/${id}`);
  await expect(visitor.getByText(caption)).toHaveCount(0);
  await expect(visitor.getByRole('button', { name: 'Approve' })).toHaveCount(0);
});

test('an event with no photos to check says so', async ({ as }) => {
  const { id } = await makeEvent(`Media Empty ${Date.now()}`);
  const page = await as('org');
  await page.goto(`/organizer/media/${id}`);
  await expect(page.getByText('No photos to check').first()).toBeVisible();
});

test('a student who is not on the team cannot open the photos', async ({ as }) => {
  const { id } = await makeEvent(`Media Private ${Date.now()}`);
  await pendingPhoto(id, 'vol', `Private shot ${Date.now()}`);
  const ann = await as('ann');
  await ann.goto(`/organizer/media/${id}`);
  await expect(ann.getByRole('button', { name: 'Approve' })).toHaveCount(0);
  const rival = await as('rival');
  await rival.goto(`/organizer/media/${id}`);
  await expect(rival.getByRole('button', { name: 'Approve' })).toHaveCount(0);
});

test('the photo list fits a phone', async ({ as }) => {
  const { id } = await makeEvent(`Media Phone ${Date.now()}`);
  await pendingPhoto(id, 'ann', `Phone shot ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto(`/organizer/media/${id}`);
  await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible();
  await expectFitsScreen(page);
});
