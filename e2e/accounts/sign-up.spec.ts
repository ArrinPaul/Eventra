import { expect, expectFitsScreen, latestEmail, test } from '../test';

test('a visitor signs up, confirms the address and gets in', async ({ as }) => {
  const page = await as(null);
  const email = `new-${Date.now()}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Name').fill('Rosa Lind');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('a-long-password');
  await page.getByRole('button', { name: /sign up|create/i }).click();
  await expect(page.getByText(/check your (email|inbox)/i).first()).toBeVisible();
  const { links } = await latestEmail(email);
  await page.goto(links.find((l) => l.includes('/api/auth/verify-email'))!);
  await expect(page).toHaveURL(/onboarding|home/);
});

test('a short password is refused', async ({ as }) => {
  const page = await as(null);
  await page.goto('/register');
  await page.getByLabel('Name').fill('Rosa Lind');
  await page.getByLabel('Email').fill('short@example.com');
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByRole('button', { name: /sign up|create/i }).click();
  await expect(page).toHaveURL(/register/);
});

test('an address that already has an account gets the same answer as a new one', async ({ as }) => {
  const page = await as(null);
  await page.goto('/register');
  await page.getByLabel('Name').fill('Someone Else');
  await page.getByLabel('Email').fill('ann@example.com');
  await page.getByLabel('Password', { exact: true }).fill('a-long-password');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByText(/check your email/i).first()).toBeVisible();
  await expect(page.getByText(/already (exists|in use|registered)/i)).toHaveCount(0);
});

test('a missing name or a broken email is refused', async ({ as }) => {
  const page = await as(null);
  await page.goto('/register');
  await page.getByLabel('Email').fill('rosa@example.com');
  await page.getByLabel('Password', { exact: true }).fill('a-long-password');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/register/);
  await page.getByLabel('Name').fill('Rosa Lind');
  await page.getByLabel('Email').fill('not-an-email');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByText(/check your email/i)).toHaveCount(0);
  await expect(page).toHaveURL(/register/);
});

test('the log-in link keeps the page asked for', async ({ as }) => {
  const page = await as(null);
  await page.goto('/register?redirect_url=%2Fexplore');
  await page.getByRole('link', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/login\?redirect_url=%2Fexplore/);
});

test('someone signed in does not see the sign-up form', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/register');
  await expect(page).not.toHaveURL(/register/);
});

test('the form fits a phone', async ({ as }) => {
  const page = await as(null, { phone: true });
  await page.goto('/register');
  await expect(page.getByLabel('Email')).toBeVisible();
  await expectFitsScreen(page);
});
