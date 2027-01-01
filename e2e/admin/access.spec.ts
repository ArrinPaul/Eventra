import { expect, expectFitsScreen, test } from '../test';

// Only an admin may open the admin page or use its actions. Everyone else is sent away, also by typing the address.
const PEOPLE_WITHOUT_ADMIN = [null, 'vol', 'ann', 'org'] as const;

for (const who of PEOPLE_WITHOUT_ADMIN) {
  test(`${who ?? 'a visitor'} is sent away from the admin page, by the menu and by address`, async ({ as }) => {
    const page = await as(who);
    await page.goto('/home');
    await expect(page.getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);
    await page.goto('/admin');
    await expect(page).not.toHaveURL(/\/admin/);
    await expect(page.getByRole('tab', { name: 'Settings', exact: true })).toHaveCount(0);
    await expect(page.getByText('Parts of the app')).toHaveCount(0);
  });
}

test('an admin reaches the admin page and its tabs', async ({ as }) => {
  const page = await as('admin');
  await page.goto('/home');
  await expect(page.getByRole('link', { name: 'Admin', exact: true }).first()).toBeVisible();
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('tab', { name: 'Settings', exact: true })).toBeVisible();
});

test('the API answers 401 or 403 to people who are not signed in', async ({ request }) => {
  const routes = [
    '/api/reports', '/api/tasks', '/api/tasks/generate', '/api/upload', '/api/issues',
    '/api/certificates/generate', '/api/certificates/distribute', '/api/certificates/preview',
    '/api/event-updates', '/api/stakeholders', '/api/tickets/verify', '/api/ai/chat',
  ];
  for (const route of routes) {
    const answer = await request.post(route, { data: route === '/api/reports' ? { eventId: '00000000-0000-4000-8000-000000000000' } : {} });
    expect([401, 403], `${route} answered ${answer.status()}`).toContain(answer.status());
  }
});

test('the admin page fits a phone for a visitor who is sent away', async ({ as }) => {
  const page = await as(null, { phone: true });
  await page.goto('/admin');
  await expectFitsScreen(page);
});
