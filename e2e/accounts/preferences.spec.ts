import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import { logIn, newMember } from './helpers';

const SWITCHES = ['Emails from organizers', 'Event reminders', 'Let people find me'];

/** Flips a switch, then checks the new state again after a reload. */
async function flipAndReload(page: Page, name: string) {
  const row = page.getByRole('switch', { name });
  const before = await row.getAttribute('aria-checked');
  const after = before === 'true' ? 'false' : 'true';
  await row.click();
  await expect(row).toHaveAttribute('aria-checked', after);
  await expect(row).toBeEnabled();
  await page.reload();
  await expect(page.getByRole('switch', { name })).toHaveAttribute('aria-checked', after);
}

test('/preferences leads to the settings with the switches', async ({ as }) => {
  const { page } = await newMember(as, 'pref-entry');
  await page.goto('/preferences');
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole('heading', { name: 'Messages and privacy' })).toBeVisible();
});

test('the emails switch stays after a reload', async ({ as }) => {
  const { page } = await newMember(as, 'pref-email');
  await page.goto('/preferences');
  await flipAndReload(page, SWITCHES[0]);
});

test('the event reminders switch stays after a reload', async ({ as }) => {
  const { page } = await newMember(as, 'pref-remind');
  await page.goto('/preferences');
  await flipAndReload(page, SWITCHES[1]);
});

test('the find-me switch stays after a reload', async ({ as }) => {
  const { page } = await newMember(as, 'pref-find');
  await page.goto('/preferences');
  await flipAndReload(page, SWITCHES[2]);
});

test('the device notifications switch works when the browser supports it', async ({ as }, testInfo) => {
  const { page } = await newMember(as, 'pref-push');
  await page.goto('/preferences');
  const push = page.getByRole('switch', { name: 'Notifications on this device' });
  if (await push.count()) {
    await flipAndReload(page, 'Notifications on this device');
  } else {
    testInfo.annotations.push({ type: 'not-run', description: 'This browser has no push support, so the switch is not shown.' });
  }
});

test('a switch change is the same on another device of the same person', async ({ as }) => {
  const { page, email } = await newMember(as, 'pref-keep');
  await page.goto('/settings');
  const row = page.getByRole('switch', { name: SWITCHES[2] });
  const before = await row.getAttribute('aria-checked');
  await row.click();
  await expect(row).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
  await expect(row).toBeEnabled();
  const saved = before === 'true' ? 'false' : 'true';

  const other = await as(null);
  await logIn(other, email);
  await expect(other).toHaveURL(/\/home$/);
  await other.goto('/settings');
  await expect(other.getByRole('switch', { name: SWITCHES[2] })).toHaveAttribute('aria-checked', saved);
});

test('a visitor is sent to log in before preferences', async ({ as }) => {
  const page = await as(null);
  await page.goto('/preferences');
  await expect(page).toHaveURL(/login/);
});
