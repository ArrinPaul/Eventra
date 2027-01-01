import { expect, expectFitsScreen, expectToast, test } from '../test';
import { setSwitch } from './helpers';

// The support email is shared by every visitor, so each test puts it back in a `finally`.
test.describe.configure({ mode: 'serial' });

const openSettings = async (page: import('@playwright/test').Page) => {
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
  await expect(page.getByLabel('Email for help')).toBeVisible();
};

test('the help email is saved and still there after a reload, and other settings stay', async ({ as }) => {
  const page = await as('admin');
  try {
    await openSettings(page);
    await page.getByLabel('Email for help').fill('help@example.com');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expectToast(page, 'Saved');

    await page.getByLabel('Suggested events', { exact: true }).click();
    await expectToast(page, 'Saved');
    await page.getByLabel('Suggested events', { exact: true }).click();
    await expectToast(page, 'Saved');

    await page.reload();
    await page.getByRole('tab', { name: 'Settings', exact: true }).click();
    await expect(page.getByLabel('Email for help')).toHaveValue('help@example.com');
    await expect(page.getByLabel('Messages', { exact: true })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByLabel('Suggested events', { exact: true })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByLabel('Close Eventra', { exact: true })).toHaveAttribute('aria-checked', 'false');

    const visitor = await as(null);
    await visitor.goto('/maintenance');
    await expect(visitor).not.toHaveURL(/\/maintenance$/);
  } finally {
    await openSettings(page);
    await page.getByLabel('Email for help').fill('');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expectToast(page, 'Saved');
    await setSwitch(page, 'Suggested events', true);
  }
});

test('the Save button waits for a change, and a broken address is refused', async ({ as }) => {
  const page = await as('admin');
  await openSettings(page);
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await expect(save).toBeDisabled();
  await page.getByLabel('Email for help').fill('not-an-email');
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.getByText('Saved', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Email for help')).toHaveValue('not-an-email');
});

test('the services check runs again and shows each service', async ({ as }) => {
  const page = await as('admin');
  await openSettings(page);
  await page.getByRole('button', { name: 'Check again', exact: true }).click();
  for (const name of ['Database', 'Email', 'Pictures and files', 'AI']) {
    await expect(page.getByRole('term').filter({ hasText: new RegExp('^' + name) })).toBeVisible();
  }
});

test('the settings tab fits a phone', async ({ as }) => {
  const page = await as('admin', { phone: true });
  await openSettings(page);
  await expectFitsScreen(page);
});
