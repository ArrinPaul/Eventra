import { expect, expectFitsScreen, test } from '../test';

test('the header links lead where they say', async ({ as }) => {
  const page = await as(null);
  await page.goto('/');
  const header = page.getByRole('banner');
  await header.getByRole('link', { name: 'Eventra home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await header.getByRole('link', { name: 'Events', exact: true }).click();
  await expect(page).toHaveURL(/\/explore/);
  await page.goto('/');
  await page.getByRole('banner').getByRole('link', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/');
  await page.getByRole('banner').getByRole('link', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/register/);
});

test('the page links and buttons lead where they say', async ({ as }) => {
  const page = await as(null);
  await page.goto('/');
  await page.getByRole('link', { name: 'Find an event' }).click();
  await expect(page).toHaveURL(/\/explore/);
  await page.goto('/');
  await page.getByRole('link', { name: 'Run an event' }).first().click();
  await expect(page).toHaveURL(/\/register/);
  await page.goto('/');
  await page.getByRole('link', { name: 'Look at events first' }).click();
  await expect(page).toHaveURL(/\/explore/);
  await page.goto('/');
  await page.getByRole('link', { name: 'Make an account' }).click();
  await expect(page).toHaveURL(/\/register/);
  await page.goto('/');
  await page.getByRole('link', { name: 'All events' }).click();
  await expect(page).toHaveURL(/\/explore/);
});

test('the "For organizers" link scrolls to the organizer section', async ({ as }) => {
  const page = await as(null);
  await page.goto('/');
  await page.getByRole('banner').getByRole('link', { name: 'For organizers' }).click();
  await expect(page).toHaveURL(/#organizers/);
  await expect(page.locator('#organizers')).toBeInViewport();
});

test('the legal links in the footer open their pages', async ({ as }) => {
  const page = await as(null);
  await page.goto('/');
  const links = page.locator('footer a[href^="/legal/"]');
  const hrefs = await links.evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')!))]);
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) {
    const response = await page.goto(href);
    expect(response?.status(), href).toBeLessThan(400);
  }
});

test('a signed-in person is sent to the app', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/');
  await expect(page).toHaveURL(/\/home/);
});

test('the landing page fits a phone', async ({ as }) => {
  const page = await as(null, { phone: true });
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Find an event' })).toBeVisible();
  await expectFitsScreen(page);
});
