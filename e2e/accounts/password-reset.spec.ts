import { expect, expectFitsScreen, latestEmail, test } from '../test';
import { logIn, newMember, PASS } from './helpers';

const NEW = 'another-long-password';
const SENT = /on its way/i;
const BROKEN = 'This link no longer works. Ask for a new one.';

test('ask for a link, open it, choose a new password, and log in with it', async ({ as }) => {
  const { page, email } = await newMember(as, 'reset');
  const visitor = await as(null);
  await visitor.goto('/forgot-password');
  await visitor.getByLabel('Email').fill(email);
  await visitor.getByRole('button', { name: 'Send me a link' }).click();
  await expect(visitor.getByText(SENT).first()).toBeVisible();

  const { links } = await latestEmail(email);
  const link = links.find((l) => /reset-password/.test(l))!;
  await visitor.goto(link);
  await expect(visitor).toHaveURL(/reset-password\?token=/);
  await visitor.getByLabel('New password').fill(NEW);
  await visitor.getByRole('button', { name: 'Save' }).click();
  await expect(visitor.getByText(/new password is saved/i).first()).toBeVisible();

  // The reset signs out the devices that were signed in before it.
  await page.goto('/home');
  await expect(page).toHaveURL(/login/);
  await logIn(visitor, email, NEW);
  await expect(visitor).toHaveURL(/\/home$/);
});

test('the old password stops working after the reset', async ({ as }) => {
  const { email } = await newMember(as, 'oldpw');
  const visitor = await as(null);
  await visitor.goto('/forgot-password');
  await visitor.getByLabel('Email').fill(email);
  await visitor.getByRole('button', { name: 'Send me a link' }).click();
  await expect(visitor.getByText(SENT).first()).toBeVisible();
  const { links } = await latestEmail(email);
  await visitor.goto(links.find((l) => /reset-password/.test(l))!);
  await visitor.getByLabel('New password').fill(NEW);
  await visitor.getByRole('button', { name: 'Save' }).click();
  await expect(visitor.getByText(/new password is saved/i).first()).toBeVisible();

  const old = await as(null);
  await logIn(old, email, PASS);
  await expect(old.getByRole('alert').getByText('The email or the password is wrong.')).toBeVisible();
});

test('a reset link works once, then says so', async ({ as }) => {
  const { email } = await newMember(as, 'used');
  const first = await as(null);
  await first.goto('/forgot-password');
  await first.getByLabel('Email').fill(email);
  await first.getByRole('button', { name: 'Send me a link' }).click();
  await expect(first.getByText(SENT).first()).toBeVisible();
  const { links } = await latestEmail(email);
  const link = links.find((l) => /reset-password/.test(l))!;
  await first.goto(link);
  await first.getByLabel('New password').fill(NEW);
  await first.getByRole('button', { name: 'Save' }).click();
  await expect(first.getByText(/new password is saved/i).first()).toBeVisible();

  const again = await as(null);
  await again.goto(link);
  await expect(again).toHaveURL(/error=/);
  await expect(again.getByText(BROKEN).first()).toBeVisible();
});

test('a made-up reset link says so when a password is chosen', async ({ as }) => {
  // HARNESS: the 400 answer for a made-up token is expected, but shared test.ts does not list 400.
  const page = await as(null);
  await page.goto('/reset-password?token=made-up-token');
  await page.getByLabel('New password').fill(NEW);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert').getByText(BROKEN)).toBeVisible();
});

test('the reset page without a link asks for an address', async ({ as }) => {
  const page = await as(null);
  await page.goto('/reset-password');
  await expect(page.getByLabel('Email')).toBeVisible();
});

test('an address with no account gets the same answer', async ({ as }) => {
  const page = await as(null);
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill('nobody-at-all-here@example.com');
  await page.getByRole('button', { name: 'Send me a link' }).click();
  await expect(page.getByText(SENT).first()).toBeVisible();
});

test('a new password that is too short is not sent', async ({ as }) => {
  const page = await as(null);
  await page.goto('/reset-password?token=made-up-token');
  await page.getByLabel('New password').fill('short');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByLabel('New password')).toBeVisible();
  await expect(page.getByText(/new password is saved/i)).toHaveCount(0);
});

test('the reset form fits a phone', async ({ as }) => {
  const page = await as(null, { phone: true });
  await page.goto('/forgot-password');
  await expect(page.getByLabel('Email')).toBeVisible();
  await expectFitsScreen(page);
});
