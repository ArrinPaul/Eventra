import { expect, expectFitsScreen, test } from '../test';

// The test environment has no AI key, so each AI button must say so in plain words and nothing may break.

test('sorting notes without an AI key says it did not work, in plain words', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/ai-tools');
  await expect(page.getByRole('tab', { name: 'Sort notes', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.getByLabel('Your notes').fill('Agreed: doors at 18:30. Ines runs the door. Buy more tape.');
  await page.getByRole('button', { name: 'Sort my notes', exact: true }).click();
  await expect(page.getByText('That did not work').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sort my notes', exact: true })).toBeEnabled();
});

test('the sort button waits for notes', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/ai-tools');
  await expect(page.getByRole('button', { name: 'Sort my notes', exact: true })).toBeDisabled();
});

test('drawing a flow without an AI key says it did not work, and the other tab still works', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/ai-tools');
  await page.getByRole('tab', { name: 'Draw a flow', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Write the diagram', exact: true })).toBeDisabled();
  await page.getByLabel('What should the diagram show?').fill('People arrive, show a ticket, get a badge.');
  await page.getByRole('button', { name: 'Write the diagram', exact: true }).click();
  await expect(page.getByText('That did not work').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Sort notes', exact: true }).click();
  await expect(page.getByLabel('Your notes')).toBeVisible();
});

test('the organizer AI insights page sends the organizer to the event tools', async ({ as }) => {
  const page = await as('org');
  await page.goto('/organizer/ai-insights');
  await expect(page).toHaveURL(/\/organizer$/);
});

test('the AI tools page fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/ai-tools');
  await expect(page.getByLabel('Your notes')).toBeVisible();
  await expectFitsScreen(page);
});
