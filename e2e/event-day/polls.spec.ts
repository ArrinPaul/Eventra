import { expect, expectFitsScreen, expectToast, test, type Page } from '../test';
import { eventId } from './fixtures';

const eventUrl = `/events/${eventId(5)}`;
const pollsTab = async (page: Page) => {
  await page.goto(eventUrl);
  await page.getByRole('tab', { name: 'Polls', exact: true }).click();
};
const card = (page: Page, question: string) => page.locator('section').filter({ has: page.getByRole('heading', { name: question, exact: true }) });

test('the organizer starts a poll, and it is there after a reload', async ({ as }) => {
  const question = `Which talk next ${Date.now()}?`;
  const page = await as('org');
  await pollsTab(page);
  await page.getByRole('button', { name: 'New poll', exact: true }).click();
  await page.getByPlaceholder('Which session should we repeat?').fill(question);
  await page.getByLabel('Answer 1').fill('Rust');
  await page.getByLabel('Answer 2').fill('Design');
  await page.getByRole('button', { name: 'Start poll', exact: true }).click();
  await expect(page.getByRole('heading', { name: question, exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Polls', exact: true }).click();
  await expect(page.getByRole('heading', { name: question, exact: true })).toBeVisible();
});

test('a poll needs a question and two answers', async ({ as }) => {
  const page = await as('org');
  await pollsTab(page);
  await page.getByRole('button', { name: 'New poll', exact: true }).click();
  await page.getByLabel('Answer 1').fill('Only one');
  await page.getByRole('button', { name: 'Start poll', exact: true }).click();
  await expect(page.getByPlaceholder('Which session should we repeat?')).toHaveJSProperty('validity.valid', false);
  await expect(page.getByLabel('Answer 2')).toHaveJSProperty('validity.valid', false);
});

test('more answers can be added, and a new poll can be cancelled', async ({ as }) => {
  const page = await as('org');
  await pollsTab(page);
  await page.getByRole('button', { name: 'New poll', exact: true }).click();
  await page.getByRole('button', { name: 'Add an answer', exact: true }).click();
  await expect(page.getByLabel('Answer 3')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByPlaceholder('Which session should we repeat?')).toHaveCount(0);
});

test('a guest votes, sees the result, and cannot vote twice', async ({ as }) => {
  const question = `Lunch or coffee ${Date.now()}?`;
  const organizer = await as('org');
  await pollsTab(organizer);
  await organizer.getByRole('button', { name: 'New poll', exact: true }).click();
  await organizer.getByPlaceholder('Which session should we repeat?').fill(question);
  await organizer.getByLabel('Answer 1').fill('Lunch');
  await organizer.getByLabel('Answer 2').fill('Coffee');
  await organizer.getByRole('button', { name: 'Start poll', exact: true }).click();
  await expect(organizer.getByRole('heading', { name: question, exact: true })).toBeVisible();

  const guest = await as('ann');
  await pollsTab(guest);
  const box = card(guest, question);
  await box.getByRole('button', { name: 'Coffee', exact: true }).click();
  await expect(box.getByRole('button', { name: 'Coffee', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(box.getByText('100%')).toBeVisible();
  await expect(box.getByText('1 vote', { exact: true })).toBeVisible();
  await box.getByRole('button', { name: 'Lunch', exact: true }).click();
  await expect(box.getByText('1 vote', { exact: true })).toBeVisible();
  await expect(box.getByRole('button', { name: 'Lunch', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('the organizer sees the results, closes the poll and reopens it', async ({ as }) => {
  const organizer = await as('org');
  await pollsTab(organizer);
  const question = `Tea or water ${Date.now()}?`;
  await organizer.getByRole('button', { name: 'New poll', exact: true }).click();
  await organizer.getByPlaceholder('Which session should we repeat?').fill(question);
  await organizer.getByLabel('Answer 1').fill('Tea');
  await organizer.getByLabel('Answer 2').fill('Water');
  await organizer.getByRole('button', { name: 'Start poll', exact: true }).click();
  const box = card(organizer, question);
  await expect(box.getByText('0 votes')).toBeVisible();

  await box.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(box.getByText('0 votes, closed')).toBeVisible();
  await expect(box.getByRole('button', { name: 'Tea', exact: true })).toBeDisabled();
  await box.getByRole('button', { name: 'Open again', exact: true }).click();
  await expect(box.getByRole('button', { name: 'Tea', exact: true })).toBeEnabled();
});

test('the organizer deletes a poll', async ({ as }) => {
  const organizer = await as('org');
  await pollsTab(organizer);
  const question = `Delete me ${Date.now()}`;
  await organizer.getByRole('button', { name: 'New poll', exact: true }).click();
  await organizer.getByPlaceholder('Which session should we repeat?').fill(question);
  await organizer.getByLabel('Answer 1').fill('Yes');
  await organizer.getByLabel('Answer 2').fill('No');
  await organizer.getByRole('button', { name: 'Start poll', exact: true }).click();
  await card(organizer, question).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(organizer.getByRole('heading', { name: question, exact: true })).toHaveCount(0);
});

test('a visitor sees the polls but cannot vote or manage them', async ({ as }) => {
  const page = await as(null);
  await pollsTab(page);
  await expect(page.getByRole('button', { name: 'New poll', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible();
  const vote = page.locator('section button[aria-pressed]').first();
  await expect(vote).toBeDisabled();
});

test('a question asked in the event is answered by the organizer', async ({ as }) => {
  const text = `Where is the cloakroom ${Date.now()}?`;
  const guest = await as('ann');
  await guest.goto(eventUrl);
  await guest.getByRole('tab', { name: 'Questions', exact: true }).click();
  await guest.getByRole('textbox', { name: 'Your message' }).fill(text);
  await guest.getByRole('checkbox', { name: 'This is a question' }).check();
  await guest.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(guest.getByText(text)).toBeVisible();
  await expect(guest.getByText('Question', { exact: true }).first()).toBeVisible();

  const organizer = await as('org');
  await organizer.goto(eventUrl);
  await organizer.getByRole('tab', { name: 'Questions', exact: true }).click();
  const row = organizer.locator('div').filter({ has: organizer.getByText(text, { exact: true }) }).filter({ has: organizer.getByRole('button', { name: 'Mark as answered', exact: true }) }).last();
  await row.getByRole('button', { name: 'Mark as answered', exact: true }).click();
  await expect(organizer.getByText('Answered', { exact: true }).first()).toBeVisible();
  await guest.reload();
  await guest.getByRole('tab', { name: 'Questions', exact: true }).click();
  await expect(guest.getByText('Answered', { exact: true }).first()).toBeVisible();
});

test('empty questions are not posted', async ({ as }) => {
  const page = await as('ann');
  await page.goto(eventUrl);
  await page.getByRole('tab', { name: 'Questions', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();
});

test('polls fit a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await pollsTab(page);
  await expectFitsScreen(page);
});
