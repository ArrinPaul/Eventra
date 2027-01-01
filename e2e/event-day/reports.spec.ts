import { expect, expectFitsScreen, test } from '../test';
import { eventId } from './fixtures';

// Climate Data Panel has finished, so it is the one with a report to write.
const reportUrl = `/events/${eventId(6)}/report`;

test('without an AI key the report says it was not written, and nothing breaks', async ({ as }) => {
  const page = await as('org');
  await page.goto(reportUrl);
  await expect(page.getByLabel('What went well? (optional)')).toBeVisible();
  await page.getByLabel('What went well? (optional)').fill('The speakers kept to time.');
  await page.getByRole('button', { name: 'Write the report', exact: true }).click();
  await expect(page.getByText('The report was not written').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Write the report', exact: true })).toBeEnabled();
});

test('the report page can be reloaded and the form is still there', async ({ as }) => {
  const page = await as('org');
  await page.goto(reportUrl);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Write the report', exact: true })).toBeVisible();
});

test('someone who did not run the event cannot open the report', async ({ as }) => {
  const page = await as('ann');
  await page.goto(reportUrl);
  await expect(page.getByRole('button', { name: 'Write the report', exact: true })).toHaveCount(0);
});

test('the report page fits a phone', async ({ as }) => {
  const page = await as('org', { phone: true });
  await page.goto(reportUrl);
  await expect(page.getByRole('button', { name: 'Write the report', exact: true })).toBeVisible();
  await expectFitsScreen(page);
});
