import { expect, expectFitsScreen, expectToast, test } from '../test';
import { setSwitch } from './helpers';

// Each switch is changed for everyone, so the tests run one after another and always switch it back on.
test.describe.configure({ mode: 'serial' });

const SWITCHES = [
  { label: 'Messages', menu: ['Messages'], pages: ['/chat'] },
  { label: 'Feed and communities', menu: ['Feed', 'Communities'], pages: ['/feed', '/community'] },
  { label: 'Points and badges', menu: ['Points and badges'], pages: ['/gamification', '/leaderboard'] },
  { label: 'Suggested events', menu: ['For you'], pages: ['/ai-recommendations'] },
] as const;

for (const { label, menu, pages } of SWITCHES) {
  test(`"${label}" off hides its menu entries and closes its pages for everyone, on brings them back`, async ({ as }) => {
    const person = await as('ann');
    await person.goto('/home');
    for (const name of menu) await expect(person.getByRole('link', { name, exact: true }).first()).toBeVisible();

    const admin = await as('admin');
    try {
      await admin.goto('/admin');
      await admin.getByRole('tab', { name: 'Settings', exact: true }).click();
      await admin.getByLabel(label, { exact: true }).click();
      await expectToast(admin, 'Saved');
      await expect(admin.getByLabel(label, { exact: true })).toHaveAttribute('aria-checked', 'false');

      await person.goto('/home');
      for (const name of menu) await expect(person.getByRole('link', { name, exact: true })).toHaveCount(0);
      for (const path of pages) {
        await person.goto(path);
        await expect(person.getByRole('heading', { name: 'Wrong door' })).toBeVisible();
      }

      await setSwitch(admin, label, true);
      await person.goto('/home');
      for (const name of menu) await expect(person.getByRole('link', { name, exact: true }).first()).toBeVisible();
      for (const path of pages) expect((await person.goto(path))?.status()).toBe(200);
    } finally {
      await setSwitch(admin, label, true);
    }
  });
}

test('the switches fit a phone', async ({ as }) => {
  const page = await as('admin', { phone: true });
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
  await expect(page.getByLabel('Messages', { exact: true })).toBeVisible();
  await expectFitsScreen(page);
});
