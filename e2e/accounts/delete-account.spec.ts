import { expect, expectFitsScreen, test } from '../test';
import { sql } from '../seed';
import { logIn, newMember } from './helpers';

const WRONG = 'The email or the password is wrong.';

test('Cancel keeps the account, and Delete it removes it for good', async ({ as }) => {
  const { page, email } = await newMember(as, 'del-me');
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Delete your account?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Delete your account?' })).toHaveCount(0);
  await page.goto('/home');
  await expect(page).toHaveURL(/\/home$/);

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete it' }).click();
  await expect(page).not.toHaveURL(/settings/);

  const visitor = await as(null);
  await logIn(visitor, email);
  await expect(visitor.getByRole('alert').getByText(WRONG)).toBeVisible();
});

test('the last admin is refused and keeps the account', async ({ as }) => {
  const { page, email } = await newMember(as, 'del-admin');
  const [{ id }] = await sql<{ id: string }[]>`select id from users where email = ${email}`;
  // Only the admin who is active counts. The sample admin is switched off for this test and switched back on after it.
  await sql`update users set role = 'admin' where id = ${id}`;
  await sql`update users set status = 'banned' where id = 'admin'`;
  try {
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByRole('button', { name: 'Delete it' }).click();
    await expect(page.getByText('You are the only admin. Make someone else admin first.').first()).toBeVisible();
    await page.goto('/home');
    await expect(page).toHaveURL(/\/home$/);
  } finally {
    await sql`update users set status = 'active' where id = 'admin'`;
  }
});

test('the delete dialog fits a phone', async ({ as }) => {
  const { page } = await newMember(as, 'del-phone', { phone: true });
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Delete your account?' })).toBeVisible();
  await expectFitsScreen(page);
});
