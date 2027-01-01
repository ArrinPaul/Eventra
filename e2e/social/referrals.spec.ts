import { expect, expectFitsScreen, expectToast, test } from '../test';
import { sql } from '../seed';

// A friend whose id ends in eight characters, so the invite code is eight characters too.
// Sample people have short ids, and a code of three characters can never be entered.
const FRIEND_ID = 'ref-friend-00000001';
const FRIEND_CODE = '00000001';

test.beforeAll(async () => {
  await sql`insert into users (id, name, email, role) values (${FRIEND_ID}, 'Friend Referrer', 'ref-friend@example.com', 'attendee') on conflict do nothing`;
});

test('a person sees their own invite code and a copy button for it', async ({ as }) => {
  const page = await as('noor');
  await page.goto('/home');
  await expect(page.getByText('You and a friend each get 250 points').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy your code' })).toBeVisible();
  await page.getByRole('button', { name: 'Copy your code' }).click();
  await expect(page.getByRole('button', { name: 'Copy your code' })).toBeVisible();
});

test('a friend code that is not eight characters is not sent', async ({ as }) => {
  const page = await as('ines');
  await page.goto('/home');
  await page.getByRole('textbox', { name: "A friend's code" }).fill('1234');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('textbox', { name: "A friend's code" })).toBeVisible();
  expect((await sql`select referred_by from users where id = 'ines'`)[0].referred_by).toBeNull();
});

test('a code nobody has is refused', async ({ as }) => {
  const page = await as('ines');
  await page.goto('/home');
  await page.getByRole('textbox', { name: "A friend's code" }).fill('zzzzzzzz');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expectToast(page, 'The code was not saved');
  await expect(page.getByText('Nobody has this code.').first()).toBeVisible();
  expect((await sql`select referred_by from users where id = 'ines'`)[0].referred_by).toBeNull();
});

test('a new account that enters a friend code is linked to that friend once', async ({ as }) => {
  const page = await as('noor');
  await page.goto('/home');
  await page.getByRole('textbox', { name: "A friend's code" }).fill(FRIEND_CODE);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expectToast(page, 'Code saved');
  await expect(page.getByRole('textbox', { name: "A friend's code" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('textbox', { name: "A friend's code" })).toHaveCount(0);
  expect((await sql`select referred_by from users where id = 'noor'`)[0].referred_by).toBe(FRIEND_ID);
});

test('the invite part fits a phone', async ({ as }) => {
  const page = await as('ines', { phone: true });
  await page.goto('/home');
  await expect(page.getByRole('button', { name: 'Copy your code' })).toBeVisible();
  await expectFitsScreen(page);
});
