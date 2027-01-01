import { expect, expectFitsScreen, expectToast, test } from '../test';
import { setSwitch } from './helpers';

// Closing Eventra affects every other test file, so it is always opened again in a `finally`.
test.describe.configure({ mode: 'serial' });

const closeSwitch = (page: import('@playwright/test').Page) => page.getByLabel('Close Eventra', { exact: true });
const openSettings = async (page: import('@playwright/test').Page) => {
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
};

test('an admin closes Eventra: visitors and attendees see "Back soon", admins still work', async ({ as }) => {
  const visitor = await as(null);
  const attendee = await as('vol');
  const page = await as('admin');
  try {
    await openSettings(page);
    await expect(page.getByText('Eventra is open', { exact: true }).first()).toBeVisible();
    await closeSwitch(page).click();
    await expectToast(page, 'Saved');
    await expect(page.getByText('Eventra is closed', { exact: true }).first()).toBeVisible();

    await visitor.goto('/explore');
    await expect(visitor).toHaveURL(/\/maintenance$/);
    await expect(visitor.getByRole('heading', { name: 'Back soon' })).toBeVisible();
    await expect(visitor.getByText('Your events and tickets are safe.').first()).toBeVisible();
    await visitor.getByRole('link', { name: 'Try again' }).click();
    await expect(visitor).toHaveURL(/\/maintenance$/);

    await attendee.goto('/tickets');
    await expect(attendee.getByRole('heading', { name: 'Back soon' })).toBeVisible();

    await page.goto('/home');
    await expect(page).not.toHaveURL(/\/maintenance$/);
    await expect(page.getByRole('link', { name: 'Explore events', exact: true }).first()).toBeVisible();
  } finally {
    await setSwitch(page, 'Close Eventra', false);
  }
});

test('when an admin opens Eventra again, visitors get in', async ({ as }) => {
  const page = await as('admin');
  try {
    await openSettings(page);
    await closeSwitch(page).click();
    await expectToast(page, 'Saved');
    await closeSwitch(page).click();
    await expectToast(page, 'Saved');
    await expect(page.getByText('Eventra is open', { exact: true }).first()).toBeVisible();

    const visitor = await as(null);
    await visitor.goto('/explore');
    await expect(visitor.getByRole('heading', { name: 'Back soon' })).toHaveCount(0);
    await expect(visitor).toHaveURL(/\/explore$/);
    await visitor.goto('/maintenance');
    await expect(visitor).not.toHaveURL(/\/maintenance$/);
  } finally {
    await setSwitch(page, 'Close Eventra', false);
  }
});

test('the Back soon page fits a phone', async ({ as }) => {
  const page = await as('admin');
  try {
    await openSettings(page);
    await closeSwitch(page).click();
    await expectToast(page, 'Saved');
    const visitor = await as(null, { phone: true });
    await visitor.goto('/explore');
    await expect(visitor.getByRole('heading', { name: 'Back soon' })).toBeVisible();
    await expectFitsScreen(visitor);
  } finally {
    await setSwitch(page, 'Close Eventra', false);
  }
});
