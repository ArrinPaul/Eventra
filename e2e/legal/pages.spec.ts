import { expect, expectFitsScreen, test } from '../test';
import { LEGAL_TITLES } from '../../src/lib/legal';

test('a visitor reaches every legal page from the footer, on a phone too', async ({ as }) => {
  const page = await as(null, { phone: true });
  for (const [slug, title] of Object.entries(LEGAL_TITLES)) {
    await page.goto('/explore');
    await page.getByRole('navigation', { name: 'Legal', exact: true }).getByRole('link', { name: title, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/legal/${slug}$`));
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expectFitsScreen(page);
  }
});

test('an unknown legal page says so', async ({ as }) => {
  const page = await as(null);
  expect((await page.goto('/legal/nothing'))?.status()).toBe(404);
});
