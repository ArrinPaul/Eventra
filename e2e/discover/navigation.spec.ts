import { expect, expectFitsScreen, test } from '../test';

const menu = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Main' });

/** Opens each link of the side menu in turn and checks that it answers without an error. */
async function everyLinkOpens(page: import('@playwright/test').Page) {
  const hrefs = await menu(page).getByRole('link').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')!))]);
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) {
    const response = await page.goto(href);
    expect(response?.status(), href).toBeLessThan(400);
    await expect(page.getByText('Wrong door'), href).toHaveCount(0);
  }
}

test('a visitor sees only the public entries', async ({ as }) => {
  const page = await as(null);
  await page.goto('/explore');
  await expect(menu(page).getByRole('link', { name: 'Home' })).toBeVisible();
  await expect(menu(page).getByRole('link', { name: 'Explore events' })).toBeVisible();
  await expect(menu(page).getByRole('link', { name: 'Search' })).toBeVisible();
  await expect(menu(page).getByRole('link', { name: 'Tickets' })).toHaveCount(0);
  await expect(menu(page).getByRole('link', { name: 'Dashboard' })).toHaveCount(0);
  await expect(menu(page).getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);
});

test('a visitor can open every entry the side menu offers', async ({ as }) => {
  const page = await as(null);
  await page.goto('/explore');
  await everyLinkOpens(page);
});

test('an attendee sees their events and people entries, but not the organizer or admin ones', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/home');
  for (const name of ['Tickets', 'My events', 'Agenda', 'For you', 'Certificates', 'Feed', 'Communities', 'Networking']) {
    await expect(menu(page).getByRole('link', { name, exact: true }), name).toBeVisible();
  }
  await expect(menu(page).getByRole('link', { name: 'Dashboard' })).toHaveCount(0);
  await expect(menu(page).getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);
});

test('an organizer sees the organize entries, but not admin', async ({ as }) => {
  const page = await as('org');
  await page.goto('/home');
  for (const name of ['Dashboard', 'Check-in', 'Sessions', 'Name badges', 'Send certificates', 'Feedback', 'Sponsors', 'Analytics', 'Writing help', 'Export data']) {
    await expect(menu(page).getByRole('link', { name, exact: true }), name).toBeVisible();
  }
  await expect(menu(page).getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);
});

test('an admin sees the admin entry', async ({ as }) => {
  const page = await as('admin');
  await page.goto('/home');
  await expect(menu(page).getByRole('link', { name: 'Admin', exact: true })).toBeVisible();
});

test('every entry an attendee sees opens without an error', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/home');
  await everyLinkOpens(page);
});

test('every entry an organizer sees opens without an error', async ({ as }) => {
  const page = await as('org');
  await page.goto('/home');
  await everyLinkOpens(page);
});

test('the admin entry opens the admin page for an admin', async ({ as }) => {
  const page = await as('admin');
  await page.goto('/home');
  await menu(page).getByRole('link', { name: 'Admin', exact: true }).click();
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.getByText('Wrong door')).toHaveCount(0);
});

test('an attendee or organizer who types the admin address does not get the admin page', async ({ as }) => {
  for (const who of ['ann', 'org'] as const) {
    const page = await as(who);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Admin', exact: true }), who).toHaveCount(0);
  }
});

test('the phone menu opens, moves to a page, and closes', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/home');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(menu(page).getByRole('link', { name: 'Explore events' })).toBeVisible();
  await menu(page).getByRole('link', { name: 'Explore events' }).click();
  await expect(page).toHaveURL(/\/explore/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expectFitsScreen(page);
});

test('the side menu can be reached and used from the keyboard', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/home');
  const explore = menu(page).getByRole('link', { name: 'Explore events' });
  for (let i = 0; i < 40 && !(await explore.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(explore).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/explore/);
});

test('the phone menu can be reached and closed from the keyboard', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/home');
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
