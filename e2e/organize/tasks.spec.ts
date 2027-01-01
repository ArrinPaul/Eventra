import { expect, expectFitsScreen, test } from '../test';
import { makeEvent } from './helpers';

const column = (page: import('@playwright/test').Page, name: string) => page.getByRole('region', { name });

async function addTask(page: import('@playwright/test').Page, content: string, priority = 'Urgent', duration = '2 days') {
  await page.getByRole('button', { name: 'Add a task' }).click();
  await page.getByLabel('What has to be done?').fill(content);
  await page.getByLabel('How urgent?').click();
  await page.getByRole('option', { name: priority }).click();
  await page.getByLabel('How long?').fill(duration);
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
}

test('an organizer adds a task and it is in To do, with its urgency and time', async ({ as }) => {
  const { path } = await makeEvent(`Tasks Add ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/tasks`);
  const content = `Book the hall ${Date.now()}`;
  await addTask(page, content);
  await expect(column(page, 'To do').getByText(content)).toBeVisible();
  await expect(column(page, 'To do').getByText('Urgent, 2 days')).toBeVisible();
  await page.reload();
  await expect(column(page, 'To do').getByText(content)).toBeVisible();
});

test('the Add button stays off while the task text is empty', async ({ as }) => {
  const { path } = await makeEvent(`Tasks Empty ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/tasks`);
  await page.getByRole('button', { name: 'Add a task' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
});

test('a task can be moved to another column and it stays there after a reload', async ({ as }) => {
  const { path } = await makeEvent(`Tasks Move ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/tasks`);
  const content = `Print the badges ${Date.now()}`;
  await addTask(page, content, 'Normal');
  await column(page, 'To do').getByRole('listitem').filter({ hasText: content }).getByLabel('Edit, move or delete').click();
  await page.getByRole('menuitem', { name: 'Move to Doing' }).click();
  await expect(column(page, 'Doing').getByText(content)).toBeVisible();
  await page.reload();
  await expect(column(page, 'Doing').getByText(content)).toBeVisible();
  await expect(column(page, 'To do').getByText(content)).toHaveCount(0);
});

test('a task can be dragged to Done', async ({ as }) => {
  const { path } = await makeEvent(`Tasks Drag ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/tasks`);
  const content = `Order the water ${Date.now()}`;
  await addTask(page, content, 'Can wait');
  await column(page, 'To do').getByText(content).dragTo(column(page, 'Done'));
  await expect(column(page, 'Done').getByText(content)).toBeVisible();
  await page.reload();
  await expect(column(page, 'Done').getByText(content)).toBeVisible();
});

test('a task can be edited, and the change is kept', async ({ as }) => {
  const { path } = await makeEvent(`Tasks Edit ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/tasks`);
  const content = `Confirm the caterer ${Date.now()}`;
  await addTask(page, content);
  await column(page, 'To do').getByRole('listitem').filter({ hasText: content }).getByLabel('Edit, move or delete').click();
  await page.getByRole('menuitem', { name: /^Edit/ }).click();
  await page.getByRole('textbox', { name: 'What has to be done?' }).fill(`${content} today`);
  await page.getByRole('button', { name: 'Save' }).click();
  await page.reload();
  await expect(column(page, 'To do').getByText(`${content} today`)).toBeVisible();
});

test('a task can be deleted and it does not come back', async ({ as }) => {
  const { path } = await makeEvent(`Tasks Delete ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/tasks`);
  const content = `Remove me ${Date.now()}`;
  await addTask(page, content);
  await column(page, 'To do').getByRole('listitem').filter({ hasText: content }).getByLabel('Edit, move or delete').click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(column(page, 'To do').getByText(content)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(content)).toHaveCount(0);
});

test('asking AI for tasks without an AI key says so in plain words', async ({ as }) => {
  const { path } = await makeEvent(`Tasks AI ${Date.now()}`);
  const page = await as('org');
  await page.goto(`${path}/tasks`);
  await page.getByRole('button', { name: 'Suggest tasks with AI' }).click();
  await expect(page.getByText('No tasks were added').first()).toBeVisible();
});

test('someone who is not on the team cannot see the task board', async ({ as }) => {
  const { path } = await makeEvent(`Tasks Private ${Date.now()}`);
  const rival = await as('rival');
  await rival.goto(`${path}/tasks`);
  await expect(rival.getByRole('button', { name: 'Add a task' })).toHaveCount(0);
  const ann = await as('ann');
  await ann.goto(`${path}/tasks`);
  await expect(ann.getByRole('button', { name: 'Add a task' })).toHaveCount(0);
});

test('the task board fits a phone', async ({ as }) => {
  const { path } = await makeEvent(`Tasks Phone ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto(`${path}/tasks`);
  await expect(page.getByRole('button', { name: 'Add a task' })).toBeVisible();
  await expectFitsScreen(page);
});
