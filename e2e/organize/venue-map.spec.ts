import { expect, expectFitsScreen, test } from '../test';
import { sql } from '../seed';
import type { Page } from '@playwright/test';
import { makeEvent } from './helpers';

/** Uploads need file storage, which the test setup does not have, so the picture is set in the database. */
async function mapEvent(title: string) {
  const event = await makeEvent(title);
  await sql`insert into event_maps (event_id, image_url, image_width, image_height, edges, created_by)
    values (${event.id}, '/grid.svg', 1000, 800, ${sql.json([])}, 'org')`;
  return event;
}

/** Clicks on the floor plan, at a share of its width and height. */
async function clickPlan(page: Page, x: number, y: number) {
  const plan = page.getByRole('group', { name: 'Venue map' });
  const box = await plan.boundingBox();
  if (!box) throw new Error('The floor plan is not on the screen');
  await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
}

/** Waits for the save, so that a reload does not cut it off. */
async function saveMap(page: Page) {
  await page.getByRole('button', { name: 'Save map' }).click();
  await expect(page.getByRole('button', { name: 'Save map' })).toBeEnabled();
  await expect(page.getByText('Map saved').first()).toBeVisible();
}

async function addPlace(page: Page, name: string, x: number, y: number) {
  await page.getByRole('tab', { name: 'Add places' }).click();
  await clickPlan(page, x, y);
  await page.getByLabel('Name').fill(name);
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
}

test('an organizer places rooms on the map, saves it, and they are there after a reload', async ({ as }) => {
  const { path } = await mapEvent(`Map Place ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/map/edit`);
  await addPlace(page, 'Main Hall', 0.3, 0.3);
  await addPlace(page, 'Foyer', 0.7, 0.5);
  await expect(page.getByText('Main Hall').first()).toBeVisible();
  await saveMap(page);
  await page.reload();
  await expect(page.locator('li').filter({ hasText: 'Main Hall' })).toBeVisible();
  await expect(page.locator('li').filter({ hasText: 'Foyer' })).toBeVisible();
});

test('a place with no name is not added', async ({ as }) => {
  const { path } = await mapEvent(`Map Wrong ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/map/edit`);
  await page.getByRole('tab', { name: 'Add places' }).click();
  await clickPlan(page, 0.5, 0.5);
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
});

test('a place can be renamed, and the new name is kept', async ({ as }) => {
  const { path } = await mapEvent(`Map Rename ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/map/edit`);
  await addPlace(page, 'Old Room', 0.4, 0.4);
  await saveMap(page);
  await page.getByRole('tab', { name: 'Change names' }).click();
  await clickPlan(page, 0.4, 0.4);
  await page.getByLabel('Name').fill('New Room');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await saveMap(page);
  await page.reload();
  await expect(page.locator('li').filter({ hasText: 'New Room' })).toBeVisible();
  await expect(page.locator('li').filter({ hasText: 'Old Room' })).toHaveCount(0);
});

test('a way is drawn between two places and it is saved', async ({ as }) => {
  const { path } = await mapEvent(`Map Ways ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/map/edit`);
  await addPlace(page, 'Hall A', 0.2, 0.6);
  await addPlace(page, 'Hall B', 0.8, 0.6);
  await page.getByRole('tab', { name: 'Draw ways' }).click();
  await clickPlan(page, 0.2, 0.6);
  await clickPlan(page, 0.8, 0.6);
  await expect(page.getByText('Ways').first()).toBeVisible();
  await saveMap(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Remove Hall A', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Venue map' }).locator('line')).toHaveCount(1);
});

test('a place can be removed', async ({ as }) => {
  const { path } = await mapEvent(`Map Remove ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/map/edit`);
  await addPlace(page, 'Temporary Tent', 0.5, 0.2);
  await page.getByRole('button', { name: 'Remove Temporary Tent' }).click();
  await saveMap(page);
  await page.reload();
  await expect(page.locator('li').filter({ hasText: 'Temporary Tent' })).toHaveCount(0);
});

test('a guest opens the finished map and sees the rooms', async ({ as }) => {
  const { path } = await mapEvent(`Map Guest ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/map/edit`);
  await addPlace(page, 'Guest Room', 0.6, 0.3);
  await saveMap(page);
  const guest = await as('ann');
  await guest.goto(`${path}/map`);
  await expect(guest.getByText('Guest Room').first()).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Save map' })).toHaveCount(0);
});

test('someone who is not on the team cannot open the map editor', async ({ as }) => {
  const { path } = await mapEvent(`Map Private ${Date.now()}`);
  const ann = await as('ann');
  await ann.goto(`${path}/map/edit`);
  await expect(ann.getByRole('button', { name: 'Save map' })).toHaveCount(0);
  const rival = await as('rival');
  await rival.goto(`${path}/map/edit`);
  await expect(rival.getByRole('button', { name: 'Save map' })).toHaveCount(0);
});

test('the map fits a phone', async ({ as }) => {
  const { path } = await mapEvent(`Map Phone ${Date.now()}`);
  const guest = await as('ann', { phone: true });
  await guest.goto(`${path}/map`);
  await expect(guest.getByRole('group', { name: 'Venue map' })).toBeVisible();
  await expectFitsScreen(guest);
});
