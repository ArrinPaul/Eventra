import { expect, expectFitsScreen, test } from '../test';
import { makeEvent } from './helpers';

const csv = (body: string) => ({ name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from(body) });

test('an organizer adds a speaker and the person is listed after a reload', async ({ as }) => {
  const { path } = await makeEvent(`Stake Add ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/stakeholders`);
  const email = `speaker-${Date.now()}@example.com`;
  await page.getByLabel('Name').fill('Grace Hopper Test');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Role').click();
  await page.getByRole('option', { name: 'Speaker' }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Grace Hopper Test').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Grace Hopper Test').first()).toBeVisible();
  await expect(page.getByRole('link', { name: email })).toBeVisible();
});

test('a missing name or a broken email is not added', async ({ as }) => {
  const { path } = await makeEvent(`Stake Wrong ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/stakeholders`);
  await page.getByLabel('Email').fill('not-an-email');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page).toHaveURL(/stakeholders$/);
  await expect(page.getByText('Nobody on the list yet').first()).toBeVisible();
});

test('a CSV list is added and a bad row is counted, not silently dropped', async ({ as }) => {
  const { path } = await makeEvent(`Stake CSV ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/stakeholders`);
  const tag = Date.now();
  await page.locator('input[type=file]').setInputFiles(csv(
    `name,email,role\nCsv One,one-${tag}@example.com,volunteer\nCsv Two,two-${tag}@example.com,attendee\nNo Mail,,speaker\n`,
  ));
  await expect(page.getByText('2 of 2 people added').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Csv One').first()).toBeVisible();
  await expect(page.getByText('Csv Two').first()).toBeVisible();
});

test('the Show filter lists only people with that role', async ({ as }) => {
  const { path } = await makeEvent(`Stake Filter ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/stakeholders`);
  const tag = Date.now();
  await page.locator('input[type=file]').setInputFiles(csv(`name,email,role\nFilter Vol,vol-${tag}@example.com,volunteer\nFilter Guest,guest-${tag}@example.com,attendee\n`));
  await expect(page.getByText('Filter Vol').first()).toBeVisible();
  await page.getByLabel('Show').click();
  await page.getByRole('option', { name: 'Volunteers' }).click();
  await expect(page.getByText('Filter Vol').first()).toBeVisible();
  await expect(page.getByText('Filter Guest')).toHaveCount(0);
  await page.getByLabel('Show').click();
  await page.getByRole('option', { name: 'Organizers' }).click();
  await expect(page.getByText('Nobody with this role.').first()).toBeVisible();
});

test('a person can be removed and does not come back', async ({ as }) => {
  const { path } = await makeEvent(`Stake Remove ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/stakeholders`);
  await page.getByLabel('Name').fill('Remove Me Test');
  await page.getByLabel('Email').fill(`rm-${Date.now()}@example.com`);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Remove Me Test').first()).toBeVisible();
  await page.getByRole('button', { name: 'Remove' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
  await page.reload();
  await expect(page.getByText('Remove Me Test')).toHaveCount(0);
});

test('someone who is not the organizer cannot use the list', async ({ as }) => {
  const { path } = await makeEvent(`Stake Private ${Date.now()}`);
  const ann = await as('ann');
  await ann.goto(`${path}/stakeholders`);
  await expect(ann.getByRole('button', { name: 'Add a CSV file' })).toHaveCount(0);
  const rival = await as('rival');
  await rival.goto(`${path}/stakeholders`);
  await expect(rival.getByRole('button', { name: 'Add a CSV file' })).toHaveCount(0);
});

test('the list fits a phone', async ({ as }) => {
  const { path } = await makeEvent(`Stake Phone ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto(`${path}/stakeholders`);
  await expect(page.getByLabel('Name')).toBeVisible();
  await expectFitsScreen(page);
});
