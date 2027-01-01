import { expect, expectFitsScreen, latestEmail, test } from '../test';
import { logIn, newMember } from './helpers';

const NEW = 'a-brand-new-password';

test('Change sends a link, and the link sets a new password', async ({ as }) => {
  const { page, email } = await newMember(as, 'set-pw');
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await expect(page.getByText('Check your email').first()).toBeVisible();

  const { links } = await latestEmail(email);
  const visitor = await as(null);
  await visitor.goto(links.find((l) => /reset-password/.test(l))!);
  await visitor.getByLabel('New password').fill(NEW);
  await visitor.getByRole('button', { name: 'Save' }).click();
  await expect(visitor.getByText(/new password is saved/i).first()).toBeVisible();

  const again = await as(null);
  await logIn(again, email, NEW);
  await expect(again).toHaveURL(/\/home$/);
});

test('Sign them out ends the other devices and keeps this one', async ({ as }) => {
  const { page, email } = await newMember(as, 'set-devices');
  const other = await as(null);
  await logIn(other, email);
  await expect(other).toHaveURL(/\/home$/);

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Sign them out' }).click();
  await expect(page.getByText('Signed out everywhere else').first()).toBeVisible();

  await other.goto('/home');
  await expect(other).toHaveURL(/login/);
  await page.goto('/home');
  await expect(page).toHaveURL(/\/home$/);
});

test('the Profile and Your data rows open their pages', async ({ as }) => {
  const { page } = await newMember(as, 'set-rows');
  await page.goto('/settings');
  await page.getByRole('link', { name: 'Open' }).nth(0).click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.goto('/settings');
  await page.getByRole('link', { name: 'Open' }).nth(1).click();
  await expect(page).toHaveURL(/\/export$/);
});

test('settings ask a visitor to log in first', async ({ as }) => {
  const page = await as(null);
  await page.goto('/settings');
  await expect(page).toHaveURL(/login/);
});

test('settings fit a phone', async ({ as }) => {
  const { page } = await newMember(as, 'set-phone', { phone: true });
  await page.goto('/settings');
  await expect(page.getByRole('button', { name: 'Sign them out' })).toBeVisible();
  await expectFitsScreen(page);
});
