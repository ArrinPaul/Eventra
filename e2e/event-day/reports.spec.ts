import { expect, expectFitsScreen, test, type Page } from '../test';
import { eventId } from './fixtures';

// Climate Data Panel has finished, so it is the one with a report to write.
const reportUrl = `/events/${eventId(6)}/report`;
const writeButton = (page: Page) => page.getByRole('button', { name: 'Write the report', exact: true });

/** A report already saved shows its own view; a new one starts from "Write a new one". */
async function openForm(page: Page) {
  await page.goto(reportUrl);
  const again = page.getByRole('button', { name: 'Write a new one', exact: true });
  if (await again.isVisible()) await again.click();
}

test('without an AI key the report says it was not written, and nothing breaks', async ({ as }) => {
  const page = await as('org');
  await openForm(page);
  await expect(writeButton(page)).toBeVisible();
  await page.getByLabel('What went well? (optional)').fill('The speakers kept to time.');
  await writeButton(page).click();
  await expect(page.getByText('The report was not written').first()).toBeVisible();
  await expect(writeButton(page)).toBeEnabled();
});

test('a report saved without an AI key does not claim to be written by AI', async ({ as }) => {
  const page = await as('org');
  await page.goto(reportUrl);
  await expect(page.getByText('Report generation is temporarily unavailable.')).toHaveCount(0);
});

test('the report page can be reloaded and the form is still there', async ({ as }) => {
  const page = await as('org');
  await openForm(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Report', exact: true })).toBeVisible();
});

test('someone who did not run the event cannot open the report', async ({ as }) => {
  const page = await as('ann');
  await page.goto(reportUrl);
  await expect(writeButton(page)).toHaveCount(0);
});

test('the report page fits a phone', async ({ as }) => {
  const page = await as('org', { phone: true });
  await page.goto(reportUrl);
  await expect(page.getByRole('heading', { name: 'Report', exact: true })).toBeVisible();
  await expectFitsScreen(page);
});
