import { expect, expectFitsScreen, test } from '../test';
import { addTicket, makeEvent } from './helpers';

test('an organizer picks an event and sees the badges of everyone registered', async ({ as }) => {
  const title = `Badge Event ${Date.now()}`;
  const { id } = await makeEvent(title, { registered: 2 });
  await addTicket(id, 'ann');
  await addTicket(id, 'vol');
  const page = await as('org');
  await page.goto('/organizer/badges');
  await page.getByLabel('Event', { exact: true }).click();
  await page.getByRole('option', { name: title }).click();
  await expect(page).toHaveURL(new RegExp(`eventId=${id}`));
  await expect(page.getByText('Ana Duarte').first()).toBeVisible();
  await expect(page.getByText('Tom Okafor').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print 2 badges' })).toBeVisible();
});

test('search narrows the badges, and a name nobody has gives no badge', async ({ as }) => {
  const { id } = await makeEvent(`Badge Search ${Date.now()}`);
  await addTicket(id, 'ann');
  await addTicket(id, 'vol');
  const page = await as('org');
  await page.goto(`/organizer/badges?eventId=${id}`);
  await page.getByRole('searchbox', { name: 'Search people' }).fill('Tom');
  await expect(page.getByText('Tom Okafor').first()).toBeVisible();
  await expect(page.getByText('Ana Duarte')).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Search people' }).fill('no such person');
  await expect(page.getByText('Nobody matches.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print 0 badges' })).toBeDisabled();
});

test('the role filter shows only people with that role', async ({ as }) => {
  const { id } = await makeEvent(`Badge Role ${Date.now()}`);
  await addTicket(id, 'ann');
  const page = await as('org');
  await page.goto(`/organizer/badges?eventId=${id}`);
  await page.getByLabel('Role').click();
  await page.getByRole('option', { name: 'Speaker' }).click();
  await expect(page.getByText('Nobody matches.').first()).toBeVisible();
  await page.getByLabel('Role').click();
  await page.getByRole('option', { name: 'Guest' }).click();
  await expect(page.getByText('Ana Duarte').first()).toBeVisible();
});

test('print sends the badges to the printer', async ({ as }) => {
  const { id } = await makeEvent(`Badge Print ${Date.now()}`);
  await addTicket(id, 'ann');
  const page = await as('org');
  await page.addInitScript(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => { (window as unknown as { printed: number }).printed += 1; };
  });
  await page.goto(`/organizer/badges?eventId=${id}`);
  await page.getByRole('button', { name: 'Print 1 badge' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
});

test('an event with nobody registered says so', async ({ as }) => {
  const { id } = await makeEvent(`Badge Empty ${Date.now()}`);
  const page = await as('org');
  await page.goto(`/organizer/badges?eventId=${id}`);
  await expect(page.getByText('Nobody is registered yet').first()).toBeVisible();
});

test('someone who is not an organizer cannot open the badges', async ({ as }) => {
  const { id } = await makeEvent(`Badge Private ${Date.now()}`);
  await addTicket(id, 'ann');
  const ann = await as('ann');
  await ann.goto(`/organizer/badges?eventId=${id}`);
  await expect(ann.getByRole('button', { name: /Print/ })).toHaveCount(0);
  await expect(ann).not.toHaveURL(/organizer\/badges/);
});

test('the badges page fits a phone', async ({ as }) => {
  const { id } = await makeEvent(`Badge Phone ${Date.now()}`);
  await addTicket(id, 'ann');
  const page = await as('org', { phone: true });
  await page.goto(`/organizer/badges?eventId=${id}`);
  await expect(page.getByRole('searchbox', { name: 'Search people' })).toBeVisible();
  await expectFitsScreen(page);
});
