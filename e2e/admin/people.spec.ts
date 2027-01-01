import { eq, inArray } from 'drizzle-orm';
import { expect, expectFitsScreen, expectToast, test } from '../test';
import { db, eventId, roleOf, s, setRole } from './helpers';

// These tests change sample people and events, so they run one after another.
test.describe.configure({ mode: 'serial' });

const row = (page: import('@playwright/test').Page, name: string) => page.getByRole('row').filter({ hasText: name });
const openTab = async (page: import('@playwright/test').Page) => {
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'People', exact: true }).click();
  await expect(page.getByLabel('Search people')).toBeVisible();
};

test('search finds people by name or email, and the role filter narrows them', async ({ as }) => {
  const page = await as('admin');
  await openTab(page);
  await page.getByLabel('Search people').fill('Ana Duarte');
  await expect(row(page, 'Ana Duarte')).toBeVisible();
  await expect(row(page, 'Tom Okafor')).toHaveCount(0);

  await page.getByLabel('Search people').fill('vol@example.com');
  await expect(row(page, 'Tom Okafor')).toBeVisible();
  await expect(row(page, 'Ana Duarte')).toHaveCount(0);

  await page.getByLabel('Search people').fill('');
  await page.getByLabel('Role').click();
  await page.getByRole('option', { name: 'organizer', exact: true }).click();
  await expect(row(page, 'Marcus Bell')).toBeVisible();
  await expect(row(page, 'Ana Duarte')).toHaveCount(0);
  await expect(page.getByText(/people$/).first()).toBeVisible();
});

test('a search with no match says nobody matches', async ({ as }) => {
  const page = await as('admin');
  await openTab(page);
  await page.getByLabel('Search people').fill('no-such-person-anywhere');
  await expect(page.getByText('Nobody matches.').first()).toBeVisible();
});

test('the people list exports to CSV', async ({ as }) => {
  const page = await as('admin');
  await openTab(page);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Export as CSV' }).click()]);
  expect(download.suggestedFilename()).toContain('people');
});

test('the list shows more people one page at a time', async ({ as }) => {
  const ids = Array.from({ length: 12 }, (_, i) => `e2e-more-${i}`);
  await db.insert(s.users).values(ids.map((id, i) => ({ id, name: `Bulk Person ${i}`, email: `${id}@example.com`, role: 'attendee' })));
  try {
    const page = await as('admin');
    await openTab(page);
    await expect(row(page, 'Bulk Person 0')).toBeVisible();
    const before = await page.getByRole('row').count();
    await page.getByRole('button', { name: 'Show more', exact: true }).click();
    await expect.poll(() => page.getByRole('row').count()).toBeGreaterThan(before);
  } finally {
    await db.delete(s.users).where(inArray(s.users.id, ids));
  }
});

test('an admin makes a student an organizer, and takes it back', async ({ as }) => {
  const original = await roleOf('ann');
  const attendee = await as('ann');
  await attendee.goto('/home');
  await expect(attendee.getByRole('link', { name: 'Check-in', exact: true })).toHaveCount(0);
  try {
    const page = await as('admin');
    await openTab(page);
    await page.getByLabel('Search people').fill('Ana Duarte');
    await page.getByRole('button', { name: 'Actions for Ana Duarte' }).click();
    await page.getByRole('menuitem', { name: 'Make organizer' }).click();
    await expectToast(page, 'Ana Duarte is now organizer');

    await attendee.goto('/home');
    await expect(attendee.getByRole('link', { name: 'Check-in', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Actions for Ana Duarte' }).click();
    await page.getByRole('menuitem', { name: 'Remove as organizer' }).click();
    await expectToast(page, 'No longer an organizer. Their events are hidden.');
    await attendee.goto('/home');
    await expect(attendee.getByRole('link', { name: 'Check-in', exact: true })).toHaveCount(0);
    // Taking the role back sets the plain attendee role; the app does not remember the old one.
    expect(await roleOf('ann')).toBe('attendee');
  } finally {
    await setRole('ann', original);
  }
});

test('taking back organizer hides that person\'s live events, and their tools go on the next click', async ({ as }) => {
  const organizerPage = await as('org');
  await organizerPage.goto('/home');
  await expect(organizerPage.getByRole('link', { name: 'Check-in', exact: true })).toBeVisible();
  const live = [0, 1, 2, 3, 4, 5].map(eventId);
  try {
    const page = await as('admin');
    await openTab(page);
    await page.getByLabel('Search people').fill('Marcus Bell');
    await page.getByRole('button', { name: 'Actions for Marcus Bell' }).click();
    await page.getByRole('menuitem', { name: 'Remove as organizer' }).click();
    await expectToast(page, 'No longer an organizer. Their events are hidden.');

    const after = await db.select({ status: s.events.status }).from(s.events).where(inArray(s.events.id, live));
    for (const event of after) expect(event.status).toBe('draft');

    await organizerPage.goto('/home');
    await expect(organizerPage.getByRole('link', { name: 'Check-in', exact: true })).toHaveCount(0);
    await organizerPage.goto('/organizer');
    await expect(organizerPage).not.toHaveURL(/\/organizer$/);
  } finally {
    await setRole('org', 'organizer');
    await db.update(s.events).set({ status: 'published' }).where(inArray(s.events.id, live.slice(0, 5)));
    await db.update(s.events).set({ status: 'active' }).where(eq(s.events.id, eventId(5)));
  }
});

test('an admin makes a person an admin, and takes it back', async ({ as }) => {
  const original = await roleOf('ann');
  try {
    const page = await as('admin');
    await openTab(page);
    await page.getByLabel('Search people').fill('Ana Duarte');
    await page.getByRole('button', { name: 'Actions for Ana Duarte' }).click();
    await page.getByRole('menuitem', { name: 'Make admin' }).click();
    await expectToast(page, 'Ana Duarte is now admin');
    await expect(await roleOf('ann')).toBe('admin');

    await page.getByRole('button', { name: 'Actions for Ana Duarte' }).click();
    await page.getByRole('menuitem', { name: 'Remove as admin' }).click();
    await expectToast(page, 'Ana Duarte is now attendee');
    await expect(await roleOf('ann')).toBe('attendee');
  } finally {
    await setRole('ann', original);
  }
});

test('the last admin cannot remove their own admin role', async ({ as }) => {
  const page = await as('admin');
  await openTab(page);
  await page.getByLabel('Search people').fill('Priya Raman');
  await page.getByRole('button', { name: 'Actions for Priya Raman' }).click();
  await expect(page.getByRole('menuitem', { name: 'Make admin' })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Remove as admin' }).click();
  await expectToast(page, 'You cannot change your own role');
  await expect(await roleOf('admin')).toBe('admin');
});

test('the people tab fits a phone', async ({ as }) => {
  const page = await as('admin', { phone: true });
  await openTab(page);
  await expect(row(page, 'Priya Raman')).toBeVisible();
  await expectFitsScreen(page);
});
