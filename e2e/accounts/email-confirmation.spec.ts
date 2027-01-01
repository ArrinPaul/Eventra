import { expect, expectFitsScreen, latestEmail, test } from '../test';

/** How many messages the fake mailbox holds for an address. */
const mailCount = async (to: string) => {
  const box = process.env.MAILBOX_URL ?? 'http://localhost:8025';
  const list = await (await fetch(`${box}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
  return list.messages.length as number;
};
import { confirmEmail, freshEmail, logIn, PASS, signUp } from './helpers';

const USED = /no longer works/i;

test('the confirmation link signs the person in, and a used link does not work again', async ({ as }) => {
  const page = await as(null);
  const email = freshEmail('confirm');
  await signUp(page, email);
  await confirmEmail(page, email);
  const { links } = await latestEmail(email);
  const link = links.find((l) => l.includes('/api/auth/verify-email'))!;

  // BUG accounts-1: a used confirmation link should say it no longer works (run 1: no notice was shown). Check the redirect of /api/auth/verify-email.
  const again = await as(null);
  await again.goto(link);
  await expect(again.getByText(USED).first()).toBeVisible();
  await expect(again).toHaveURL(/login/);
});

test('logging in before confirming is refused, and a new link is sent', async ({ as }) => {
  const page = await as(null);
  const email = freshEmail('early');
  await signUp(page, email);
  const first = (await latestEmail(email)).links.find((l) => l.includes('/api/auth/verify-email'));
  const before = await mailCount(email);

  const visitor = await as(null);
  await logIn(visitor, email, PASS);
  await expect(visitor.getByText('Confirm your email first. We just sent you a new link.')).toBeVisible();
  await expect(async () => expect(await mailCount(email)).toBeGreaterThan(before)).toPass({ timeout: 15_000 });
  const newest = (await latestEmail(email)).links.find((l) => l.includes('/api/auth/verify-email'));
  expect(newest).toBeTruthy();
  expect(newest).not.toEqual(first);
});

test('a broken confirmation link says so and offers a new one', async ({ as }) => {
  const page = await as(null);
  await page.goto('/api/auth/verify-email?token=not-a-real-token&callbackURL=%2Fonboarding');
  await expect(page.getByText(USED).first()).toBeVisible();
  await expect(page).toHaveURL(/login/);
});

test('the confirm screen fits a phone', async ({ as }) => {
  const page = await as(null, { phone: true });
  await signUp(page, freshEmail('phone'));
  await expectFitsScreen(page);
});
