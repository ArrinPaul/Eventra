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
