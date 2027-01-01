import { expect, expectFitsScreen, test } from '../test';
import { sql } from '../seed';

const REG = 'Registration Confirmed';
const DOORS = 'Doors open at 18:30';

async function notify(userId: string, title: string, link: string | null = null) {
  await sql`insert into notifications (user_id, title, message, type, link) values (${userId}, ${title}, 'Made by a test', 'info', ${link})`;
}

test('a signed-in person sees their notifications, with unread ones marked', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/notifications');
  await expect(page.getByText(REG)).toBeVisible();
  await expect(page.getByText(DOORS)).toBeVisible();
  await expect(page.getByText('1 unread')).toBeVisible();
});

test('someone with no notifications sees the empty message, and not another person\'s', async ({ as }) => {
  const page = await as('vol');
  await page.goto('/notifications');
  await expect(page.getByText('Nothing new')).toBeVisible();
  await expect(page.getByText(REG)).toHaveCount(0);
});

test('a new notification arrives on the open page without a reload', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/home');
  const title = `Live ping ${Date.now()}`;
  await notify('ann', title);
  await expect(page.getByText(title).first()).toBeVisible({ timeout: 45_000 });
});

test('a notification with a link opens the page it is about and is marked read', async ({ as }) => {
  const [campus] = await sql<{ id: string }[]>`select id from communities where name = 'Campus Designers'`;
  const title = `Link to community ${Date.now()}`;
  await notify('ann', title, `/community/${campus.id}`);
  const page = await as('ann');
  await page.goto('/notifications');
  await page.getByRole('link', { name: new RegExp(title) }).click();
  await expect(page).toHaveURL(new RegExp(`/community/${campus.id}`));
  await expect(page.getByRole('heading', { name: 'Campus Designers' })).toBeVisible();
  await page.goto('/notifications');
  await expect(page.getByRole('link', { name: new RegExp(title) }).getByText('Unread')).toHaveCount(0);
});

test('one notification is marked read by opening it, and the page count goes down', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/notifications');
  const item = page.getByRole('button', { name: new RegExp(REG) });
  await expect(item.getByText('Unread')).toHaveCount(1);
  await item.click();
  await expect(item.getByText('Unread')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: new RegExp(REG) }).getByText('Unread')).toHaveCount(0);
});

test('all notifications are marked read at once', async ({ as }) => {
  await notify('ann', `Another unread ${Date.now()}`);
  const page = await as('ann');
  await page.goto('/notifications');
  await expect(page.getByText(/\d+ unread/)).toBeVisible();
  await page.getByRole('button', { name: 'Mark all as read', exact: true }).click();
  await expect(page.getByText(/\d+ unread/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mark all as read', exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/\d+ unread/)).toHaveCount(0);
});

test('a notification is deleted and stays deleted after a reload', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/notifications');
  await page.getByRole('button', { name: `Delete "${DOORS}"` }).click();
  await expect(page.getByText(DOORS)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(DOORS)).toHaveCount(0);
  await expect(page.getByText(REG)).toBeVisible();
});

test('the menu shows how many notifications are unread', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/home');
  // BUG social-6: the menu link to Notifications has no unread count.
  await expect(page.getByRole('link', { name: /Notifications\s*\d+/ })).toBeVisible();
});

test('the notifications page fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/notifications');
  await expect(page.getByText(REG)).toBeVisible();
  await expectFitsScreen(page);
});
