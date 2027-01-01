import { expect, expectFitsScreen, test } from '../test';
import { newEvent } from './events';

test('saving an event needs a sign-in for a visitor', async ({ as }) => {
  const event = await newEvent({ title: 'QA save as visitor' });
  const page = await as(null);
  await page.goto(`/events/${event.id}`);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
});

test('a person saves an event, it stays saved after reload, and shows in My events', async ({ as }) => {
  const event = await newEvent({ title: 'QA saved event' });
  const page = await as('ann');
  await page.goto(`/events/${event.id}`);
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await save.click();
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();
  await page.goto('/my-events');
  await page.getByRole('tab', { name: 'Saved' }).click();
  await expect(page.getByRole('link', { name: 'QA saved event' })).toBeVisible();
});

test('a saved event can be removed from My events', async ({ as }) => {
  const event = await newEvent({ title: 'QA remove from saved' });
  const page = await as('ann');
  await page.goto(`/events/${event.id}`);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();
  await page.goto('/my-events');
  await page.getByRole('tab', { name: 'Saved' }).click();
  await page.getByRole('button', { name: 'Remove QA remove from saved' }).click();
  await expect(page.getByRole('link', { name: 'QA remove from saved' })).toHaveCount(0);
  await page.reload();
  await page.getByRole('tab', { name: 'Saved' }).click();
  await expect(page.getByRole('link', { name: 'QA remove from saved' })).toHaveCount(0);
});

test('unsaving on the event page brings the button back, and another person does not see it saved', async ({ as }) => {
  const event = await newEvent({ title: 'QA unsave' });
  const page = await as('ann');
  await page.goto(`/events/${event.id}`);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Saved', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();
  const other = await as('vol');
  await other.goto(`/events/${event.id}`);
  await expect(other.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
  await expect(other.getByRole('button', { name: 'Saved', exact: true })).toHaveCount(0);
});

test('the save button fits a phone', async ({ as }) => {
  const event = await newEvent({ title: 'QA phone save' });
  const page = await as('ann', { phone: true });
  await page.goto(`/events/${event.id}`);
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
  await expectFitsScreen(page);
});
