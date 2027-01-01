import type { Page } from '@playwright/test';
import { expect, latestEmail, type OpenAs } from '../test';

/** Password for the accounts these tests sign up themselves. */
export const PASS = 'a-long-password';

export type Kind = 'student' | 'professional' | 'organizer';

/** An address no other test uses. */
export const freshEmail = (tag: string) => `qa-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

export async function signUp(page: Page, email: string, name = 'Qa Person', password = PASS) {
  await page.goto('/register');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByText(/check your email/i).first()).toBeVisible();
}

/** Opens the confirmation link from the mailbox and agrees to the terms. The page is then signed in and on onboarding. */
export async function confirmEmail(page: Page, email: string) {
  const { links } = await latestEmail(email);
  await page.goto(links.find((l) => l.includes('/api/auth/verify-email'))!);
  await expect(page).toHaveURL(/agree/);
  await page.getByLabel('I am 18 or older').check();
  await page.getByLabel(/I agree to the terms/).check();
  await page.getByRole('button', { name: 'Agree and go on' }).click();
  await expect(page).toHaveURL(/onboarding/);
}

export async function logIn(page: Page, email: string, password = PASS) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

/** Goes through the two onboarding steps as the given kind of person. */
export async function onboard(page: Page, kind: Kind) {
  await page.getByText({ student: 'I study', professional: 'I work', organizer: 'I run events' }[kind], { exact: true }).click();
  if (kind === 'student') await page.getByLabel('Where do you study?').fill('Lisbon University');
  if (kind === 'professional') {
    await page.getByLabel('Where do you work?').fill('Northwind');
    await page.getByLabel('What do you do?').fill('Designer');
    await page.getByLabel('Country').fill('Portugal');
  }
  if (kind === 'organizer') {
    await page.getByLabel('Organization or group').fill('Night Owls Club');
    await page.getByLabel('Your role there').fill('Host');
  }
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: 'What do you like?' })).toBeVisible();
  await page.getByRole('button', { name: 'Music', exact: true }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(kind === 'organizer' ? /\/organizer$/ : /\/home$/);
}

/** A new person who has confirmed the address and is on the onboarding steps. */
export async function newPerson(as: OpenAs, tag: string, options: { phone?: boolean } = {}) {
  const page = await as(null, options);
  const email = freshEmail(tag);
  await signUp(page, email);
  await confirmEmail(page, email);
  return { page, email };
}

/** A new person who has finished onboarding as a student and is on home. */
export async function newMember(as: OpenAs, tag: string, options: { phone?: boolean } = {}) {
  const person = await newPerson(as, tag, options);
  await onboard(person.page, 'student');
  return person;
}
