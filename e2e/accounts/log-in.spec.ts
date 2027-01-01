import { expect, expectFitsScreen, test } from '../test';
import { logIn, PASS } from './helpers';
import { PASSWORD } from '../people';

const WRONG = 'The email or the password is wrong.';

test('the right password opens home', async ({ as }) => {
  const page = await as(null);
  await logIn(page, 'ann@example.com', PASSWORD);
  await expect(page).toHaveURL(/\/home$/);
});

test('a wrong password is refused and the form stays', async ({ as }) => {
  const page = await as(null);
  await logIn(page, 'ann@example.com', 'not-the-password');
  await expect(page.getByRole('alert').getByText(WRONG)).toBeVisible();
  await expect(page).toHaveURL(/login/);
});

test('an unknown address gets the same answer as a wrong password', async ({ as }) => {
  const page = await as(null);
  await logIn(page, 'nobody-here-at-all@example.com', PASS);
  await expect(page.getByRole('alert').getByText(WRONG)).toBeVisible();
});

test('an empty form is not sent', async ({ as }) => {
  const page = await as(null);
  await page.goto('/login');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/login/);
  await expect(page.getByLabel('Email')).toBeVisible();
});

test('after logging in, the person lands on the page they asked for', async ({ as }) => {
  const page = await as(null);
  await page.goto('/login?redirect_url=%2Fexplore');
  await page.getByLabel('Email').fill('ann@example.com');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/explore$/);
});

test('a redirect to another website is not followed', async ({ as }) => {
  for (const unsafe of ['https%3A%2F%2Fexample.org', '%2F%2Fexample.org', '%2F%5Cexample.org']) {
    const page = await as(null);
    await page.goto(`/login?redirect_url=${unsafe}`);
    await page.getByLabel('Email').fill('ann@example.com');
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/home$/);
  }
});

test('someone signed in is sent past the log-in form', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/login');
  await expect(page).not.toHaveURL(/login/);
});

test('the links on the log-in form go where they say', async ({ as }) => {
  const page = await as(null);
  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot password' }).click();
  await expect(page).toHaveURL(/forgot-password/);
  await page.goto('/login');
  await page.getByRole('link', { name: 'Make an account' }).click();
  await expect(page).toHaveURL(/register/);
  await page.goto('/login');
  await page.getByRole('link', { name: 'See the events' }).click();
  await expect(page).toHaveURL(/explore/);
});

test('signing out ends the session', async ({ as }) => {
  // HARNESS: the fixture also reports ERR_SSL_PROTOCOL_ERROR and a failed RSC prefetch of /settings (both outside this folder); see run 1.
  const page = await as(null);
  await logIn(page, 'ann@example.com', PASSWORD);
  await expect(page).toHaveURL(/\/home$/);
  await page.getByRole('button', { name: 'Sign out' }).first().click();
  await expect(page).toHaveURL(/login|\/$/);
  await page.goto('/home');
  await expect(page).toHaveURL(/login/);
});

test('the log-in form fits a phone', async ({ as }) => {
  const page = await as(null, { phone: true });
  await page.goto('/login');
  await expect(page.getByLabel('Email')).toBeVisible();
  await expectFitsScreen(page);
});
