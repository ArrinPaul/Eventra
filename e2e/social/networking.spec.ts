import type { Page } from '@playwright/test';
import { expect, expectFitsScreen, test } from '../test';

const row = (page: Page, name: string) => page.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) }).last(); // the suggestions above list the same people

async function openTab(page: Page, name: RegExp) {
  await page.goto('/networking');
  await page.getByRole('tab', { name }).click();
}

test('a person sends a connection request and it waits for an answer', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/networking');
  await row(page, 'Sam Whitlock').getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(row(page, 'Sam Whitlock')).toHaveCount(0);
  await openTab(page, /Connections/);
  await expect(page.getByRole('heading', { name: 'Waiting for an answer' })).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: /Connections/ }).click();
  await expect(row(page, 'Sam Whitlock').getByRole('button', { name: 'Take back', exact: true })).toBeVisible();
});

test('the receiver accepts the request and both see the connection', async ({ as }) => {
  const sam = await as('sam');
  await openTab(sam, /Connections/);
  await expect(sam.getByRole('heading', { name: 'Want to connect' })).toBeVisible();
  await row(sam, 'Ana Duarte').getByRole('button', { name: 'Accept', exact: true }).click();
  await sam.reload();
  await sam.getByRole('tab', { name: /Connections/ }).click();
  await expect(sam.getByRole('heading', { name: 'Your connections' })).toBeVisible();
  await expect(row(sam, 'Ana Duarte')).toBeVisible();

  const ann = await as('ann');
  await openTab(ann, /Connections/);
  await expect(row(ann, 'Sam Whitlock').getByRole('button', { name: 'Remove', exact: true })).toBeVisible();
});

test('a request can be refused and the requester has nothing left', async ({ as }) => {
  const vol = await as('vol');
  await vol.goto('/networking');
  await row(vol, 'Ana Duarte').getByRole('button', { name: 'Connect', exact: true }).click();

  const ann = await as('ann');
  await openTab(ann, /Connections/);
  await expect(ann.getByRole('heading', { name: 'Want to connect' })).toBeVisible();
  await row(ann, 'Tom Okafor').getByRole('button', { name: 'Decline', exact: true }).click();
  await ann.reload();
  await ann.getByRole('tab', { name: /Connections/ }).click();
  await expect(row(ann, 'Tom Okafor')).toHaveCount(0);

  await openTab(vol, /Connections/);
  await expect(vol.getByRole('heading', { name: 'Waiting for an answer' })).toHaveCount(0);
  await expect(row(vol, 'Ana Duarte')).toHaveCount(0);
});

test('a connection is removed by either side', async ({ as }) => {
  const ann = await as('ann');
  await openTab(ann, /Connections/);
  await row(ann, 'Sam Whitlock').getByRole('button', { name: 'Remove', exact: true }).click();
  await ann.reload();
  await ann.getByRole('tab', { name: /Connections/ }).click();
  await expect(row(ann, 'Sam Whitlock')).toHaveCount(0);

  const sam = await as('sam');
  await openTab(sam, /Connections/);
  await expect(row(sam, 'Ana Duarte')).toHaveCount(0);
});

test('a person who is not found is not listed', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/networking');
  await page.getByRole('searchbox', { name: 'Search people' }).fill('zzqq');
  await expect(page.getByText('Nobody matches').first()).toBeVisible();
});

test('the networking page fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/networking');
  await expect(page.getByRole('tab', { name: /Find people/ })).toBeVisible();
  await expectFitsScreen(page);
});
