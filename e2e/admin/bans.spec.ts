import { eq } from 'drizzle-orm';
import { expect, expectFitsScreen, expectToast, test } from '../test';
import { db, s } from './helpers';

// Bans change sample people, so the tests run one after another and always lift the ban at the end.
test.describe.configure({ mode: 'serial' });

const REASON = 'Repeated spam in the chat';

const openPeople = async (page: import('@playwright/test').Page) => {
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'People', exact: true }).click();
  await page.getByLabel('Search people').fill('Noor Haddad');
  await expect(page.getByRole('row').filter({ hasText: 'Noor Haddad' })).toBeVisible();
};

const bannedState = async (id: 'noor' | 'admin') => {
  const [row] = await db.select({ status: s.users.status, reason: s.users.banReason }).from(s.users).where(eq(s.users.id, id));
  return row;
};

test('an admin bans a person with a reason, and the person is blocked in an open tab', async ({ as }) => {
  const person = await as('noor');
  await person.goto('/home');
  await expect(person.getByRole('link', { name: 'Explore events', exact: true }).first()).toBeVisible();
  try {
    const page = await as('admin');
    await openPeople(page);
    await page.getByRole('button', { name: 'Actions for Noor Haddad' }).click();
    await page.getByRole('menuitem', { name: 'Ban', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByText('Ban Noor Haddad?').first()).toBeVisible();
    const confirm = dialog.getByRole('button', { name: 'Ban', exact: true });
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel('Why?').fill('   ');
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel('Why?').fill(REASON);
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expectToast(page, 'Banned');
    await expect(page.getByRole('row').filter({ hasText: 'Noor Haddad' }).getByText('Banned', { exact: true })).toBeVisible();
    await expect(bannedState('noor')).resolves.toMatchObject({ status: 'banned', reason: REASON });

    // The open tab is stopped the next time it asks for a page, and cannot use the app.
    await person.goto('/home');
    await expect(person.getByRole('heading', { name: 'Your account is blocked' })).toBeVisible();
    await expect(person.getByText(`Reason: ${REASON}`).first()).toBeVisible();
    await expect(person.getByRole('link', { name: 'Explore events', exact: true }).first()).toHaveCount(0);
    await person.goto('/tickets');
    await expect(person.getByRole('heading', { name: 'Your account is blocked' })).toBeVisible();
  } finally {
    await db.update(s.users).set({ status: 'active', banReason: null }).where(eq(s.users.id, 'noor'));
  }
});

test('the ban dialog can be cancelled, and a ban needs a reason', async ({ as }) => {
  const page = await as('admin');
  await openPeople(page);
  await page.getByRole('button', { name: 'Actions for Noor Haddad' }).click();
  await page.getByRole('menuitem', { name: 'Ban', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(bannedState('noor')).resolves.toMatchObject({ status: 'active' });
});

test('an admin cannot ban themselves', async ({ as }) => {
  const page = await as('admin');
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'People', exact: true }).click();
  await page.getByLabel('Search people').fill('Priya Raman');
  await page.getByRole('button', { name: 'Actions for Priya Raman' }).click();
  await page.getByRole('menuitem', { name: 'Ban', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByLabel('Why?').fill('Testing the self ban');
  await dialog.getByRole('button', { name: 'Ban', exact: true }).click();
  await expectToast(page, 'That did not work');
  await expect(bannedState('admin')).resolves.toMatchObject({ status: 'active' });
});

test('an admin lifts a ban, and the person can use the app again', async ({ as }) => {
  await db.update(s.users).set({ status: 'banned', banReason: REASON }).where(eq(s.users.id, 'noor'));
  const person = await as('noor');
  await person.goto('/home');
  await expect(person.getByRole('heading', { name: 'Your account is blocked' })).toBeVisible();
  try {
    const page = await as('admin');
    await openPeople(page);
    await expect(page.getByText('Banned', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Actions for Noor Haddad' }).click();
    await page.getByRole('menuitem', { name: 'Lift the ban' }).click();
    await expectToast(page, 'They can sign in again');
    await expect(bannedState('noor')).resolves.toMatchObject({ status: 'active', reason: null });
    await person.goto('/home');
    await expect(person.getByRole('link', { name: 'Explore events', exact: true }).first()).toBeVisible();
  } finally {
    await db.update(s.users).set({ status: 'active', banReason: null }).where(eq(s.users.id, 'noor'));
  }
});

test('the people tab fits a phone', async ({ as }) => {
  const page = await as('admin', { phone: true });
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'People', exact: true }).click();
  await expect(page.getByLabel('Search people')).toBeVisible();
  await expectFitsScreen(page);
});
