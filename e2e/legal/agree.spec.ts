import { sql } from '../seed';
import { expect, expectFitsScreen, test } from '../test';

test('someone who has not agreed to the current terms is asked, once', async ({ as }) => {
  await sql`update users set terms_version = 'old' where id = 'leo'`;
  const page = await as('leo');
  await page.goto('/tickets');
  await expect(page).toHaveURL(/\/agree$/);

  const go = page.getByRole('button', { name: 'Agree and go on' });
  await page.getByLabel('I am 18 or older').check();
  await go.click();
  await expect(page, 'both boxes are needed').toHaveURL(/\/agree$/);

  await page.getByLabel(/I agree to the terms/).check();
  await go.click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto('/tickets');
  await expect(page).toHaveURL(/\/tickets$/);
  await page.goto('/agree');
  await expect(page).toHaveURL(/\/home$/);
  const [row] = await sql`select terms_version, terms_accepted_at from users where id = 'leo'`;
  expect(row.terms_version).not.toBe('old');
  expect(Date.now() - row.terms_accepted_at.getTime()).toBeLessThan(24 * 3_600_000);
});

test('the agreement needs an account and fits a phone', async ({ as }) => {
  const visitor = await as(null);
  await visitor.goto('/agree');
  await expect(visitor).toHaveURL(/\/login/);

  await sql`update users set terms_version = null where id = 'leo'`;
  const phone = await as('leo', { phone: true });
  await phone.goto('/home');
  await expect(phone.getByRole('heading', { name: 'Before you go on' })).toBeVisible();
  await expectFitsScreen(phone);
  await phone.getByLabel('I am 18 or older').check();
  await phone.getByLabel(/I agree to the terms/).check();
  await phone.getByRole('button', { name: 'Agree and go on' }).click();
  await expect(phone).toHaveURL(/\/home$/);
});
