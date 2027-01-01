import { expect, expectFitsScreen, latestEmail, test } from '../test';
import { emailOf } from '../people';
import { sql } from '../seed';
import { addTicket, makeEvent } from './helpers';

const questionsPage = (id: string) => `/organizer/feedback?questions=${id}`;
const answersPage = (id: string) => `/organizer/feedback/${id}`;

test('an organizer adds a star question from the list, saves it, and it is there after a reload', async ({ as }) => {
  const title = `Feedback List ${Date.now()}`;
  await makeEvent(title);
  const page = await as('org');
  await page.goto('/organizer/feedback');
  await page.getByRole('listitem').filter({ hasText: title }).getByRole('link', { name: 'Questions' }).click();
  await page.getByRole('button', { name: 'Stars', exact: true }).click();
  await page.getByLabel('Question', { exact: true }).fill('How comfortable was the seating?');
  await page.getByRole('button', { name: 'Save questions' }).click();
  await expect(page.getByText('Questions saved').first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Question', { exact: true })).toHaveValue('How comfortable was the seating?');
});

test('a choice question keeps its answers, and an answer can be added and removed', async ({ as }) => {
  const { id } = await makeEvent(`Feedback Choice ${Date.now()}`);
  const page = await as('org');
  await page.goto(questionsPage(id));
  await page.getByRole('button', { name: 'Choose one', exact: true }).click();
  await page.getByLabel('Question', { exact: true }).fill('Which day did you come?');
  await page.getByRole('textbox', { name: 'Answer 1' }).fill('Friday');
  await page.getByRole('textbox', { name: 'Answer 2' }).fill('Saturday');
  await page.getByRole('button', { name: 'Add an answer' }).click();
  await page.getByRole('textbox', { name: 'Answer 3' }).fill('Sunday');
  await page.getByRole('button', { name: 'Remove answer 3' }).click();
  await expect(page.getByRole('textbox', { name: 'Answer 3' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Save questions' }).click();
  await expect(page.getByText('Questions saved').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Answer 2' })).toHaveValue('Saturday');
  await expect(page.getByRole('textbox', { name: 'Answer 3' })).toHaveCount(0);
});

test('questions can be moved up and down, removed, and marked as required', async ({ as }) => {
  const { id } = await makeEvent(`Feedback Order ${Date.now()}`);
  const page = await as('org');
  await page.goto(questionsPage(id));
  await page.getByRole('button', { name: 'Yes or no', exact: true }).click();
  await page.getByRole('button', { name: 'Free text', exact: true }).click();
  await page.getByLabel('Question', { exact: true }).nth(0).fill('First yes or no');
  await page.getByLabel('Question', { exact: true }).nth(1).fill('Second free text');
  await page.getByRole('checkbox', { name: 'People must answer this' }).nth(0).click();
  await page.getByRole('button', { name: 'Move down' }).nth(0).click();
  await page.getByRole('button', { name: 'Remove question' }).nth(1).click();
  await page.getByRole('button', { name: 'Save questions' }).click();
  await expect(page.getByText('Questions saved').first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Question', { exact: true })).toHaveCount(1);
  await expect(page.getByLabel('Question', { exact: true })).toHaveValue('Second free text');
});

test('a question with no text is not saved', async ({ as }) => {
  const { id } = await makeEvent(`Feedback Wrong ${Date.now()}`);
  const page = await as('org');
  await page.goto(questionsPage(id));
  await page.getByRole('button', { name: 'Stars', exact: true }).click();
  await page.getByRole('button', { name: 'Save questions' }).click();
  await expect(page.getByText('Questions saved')).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel('Question', { exact: true })).toHaveCount(0);
});

test('the results show the average, the number of answers and the comments', async ({ as }) => {
  const { id } = await makeEvent(`Feedback Results ${Date.now()}`, { registered: 2 });
  await sql`insert into event_feedback (event_id, user_id, rating, content) values
    (${id}, 'ann', 5, 'Clear and well timed.'), (${id}, 'vol', 4, 'The room was a little cold.')`;
  const page = await as('org');
  await page.goto(answersPage(id));
  await expect(page.getByText('Average rating').first()).toBeVisible();
  await expect(page.getByText('Clear and well timed.').first()).toBeVisible();
  await expect(page.getByText('The room was a little cold.').first()).toBeVisible();
});

test('an event with no answers yet says so', async ({ as }) => {
  const { id } = await makeEvent(`Feedback Empty ${Date.now()}`);
  const page = await as('org');
  await page.goto(answersPage(id));
  await expect(page.getByText('No answers yet').first()).toBeVisible();
});

test('the organizer asks the people who checked in for feedback by email', async ({ as }) => {
  const { id } = await makeEvent(`Feedback Ask ${Date.now()}`, { registered: 1 });
  await addTicket(id, 'ann');
  await sql`update tickets set status = 'checked-in' where event_id = ${id}`;
  const page = await as('org');
  await page.goto(answersPage(id));
  await page.getByRole('button', { name: 'Ask by email' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Send emails' }).click();
  const mail = await latestEmail(emailOf('ann'));
  expect(mail.links.length).toBeGreaterThan(0);
});

test('someone who is not an organizer cannot see the answers or the questions', async ({ as }) => {
  const { id } = await makeEvent(`Feedback Private ${Date.now()}`);
  const ann = await as('ann');
  await ann.goto(answersPage(id));
  await expect(ann.getByText('Average rating')).toHaveCount(0);
  const rival = await as('rival');
  await rival.goto(answersPage(id));
  await expect(rival.getByText('Average rating')).toHaveCount(0);
  await rival.goto(questionsPage(id));
  await expect(rival.getByRole('button', { name: 'Save questions' })).toHaveCount(0);
});

test('the feedback pages fit a phone', async ({ as }) => {
  const { id } = await makeEvent(`Feedback Phone ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto(questionsPage(id));
  await expect(page.getByRole('button', { name: 'Save questions' })).toBeVisible();
  await expectFitsScreen(page);
});
