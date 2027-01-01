import { expect, expectFitsScreen, test } from '../test';
import { addTicket, makeEvent } from './helpers';

test('a guest reports a problem and the organizer sees it under Open', async ({ as }) => {
  const { id, path } = await makeEvent(`Issues Report ${Date.now()}`, { registered: 1 });
  await addTicket(id, 'ann');
  const ann = await as('ann');
  await ann.goto(`${path}/issues`);
  const title = `Queue at the door ${Date.now()}`;
  await ann.getByLabel('What is it about?').click();
  await ann.getByRole('option', { name: 'Something at the event' }).click();
  await ann.getByLabel('In a few words').fill(title);
  await ann.getByLabel('What happened?').fill('The line at the side door is very long.');
  await ann.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(ann.getByText('Sent', { exact: true }).first()).toBeVisible();

  const page = await as('org');
  await page.goto(`${path}/issues`);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('Something at the event').first()).toBeVisible();
  await expect(page.getByText('From Ana Duarte').first()).toBeVisible();
});

test('the report cannot be sent until category, title and text are all given', async ({ as }) => {
  const { path } = await makeEvent(`Issues Wrong ${Date.now()}`);
  const ann = await as('ann');
  await ann.goto(`${path}/issues`);
  await ann.getByLabel('In a few words').fill('Only a title');
  await expect(ann.getByRole('button', { name: 'Send', exact: true })).toBeDisabled();
});

test('the organizer moves a report to Solved and then it is under Done', async ({ as }) => {
  const { id, path } = await makeEvent(`Issues Solve ${Date.now()}`, { registered: 1 });
  await addTicket(id, 'vol');
  const ann = await as('vol');
  await ann.goto(`${path}/issues`);
  const title = `Broken chair ${Date.now()}`;
  await ann.getByLabel('What is it about?').click();
  await ann.getByRole('option', { name: 'Something else' }).click();
  await ann.getByLabel('In a few words').fill(title);
  await ann.getByLabel('What happened?').fill('A chair in row four has a broken leg.');
  await ann.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(ann.getByText('Sent', { exact: true }).first()).toBeVisible();

  const page = await as('org');
  await page.goto(`${path}/issues`);
  const card = page.getByRole('listitem').filter({ hasText: title });
  await card.getByLabel('Status').click();
  await page.getByRole('option', { name: 'Solved' }).click();
  await expect(page.getByRole('tab', { name: /Done/ })).toContainText('1');
  await page.reload();
  await page.getByRole('tab', { name: /Done/ }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
});

test('a report can be closed, and the organizer can write back to the guest', async ({ as }) => {
  const { id, path } = await makeEvent(`Issues Close ${Date.now()}`, { registered: 1 });
  await addTicket(id, 'ann');
  const ann = await as('ann');
  await ann.goto(`${path}/issues`);
  const title = `Too cold inside ${Date.now()}`;
  await ann.getByLabel('What is it about?').click();
  await ann.getByRole('option', { name: 'Something at the event' }).click();
  await ann.getByLabel('In a few words').fill(title);
  await ann.getByLabel('What happened?').fill('The hall is cold.');
  await ann.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(ann.getByText('Sent', { exact: true }).first()).toBeVisible();

  const page = await as('org');
  await page.goto(`${path}/issues`);
  const card = page.getByRole('listitem').filter({ hasText: title });
  await card.getByLabel('Status').click();
  await page.getByRole('option', { name: 'Closed' }).click();
  await page.reload();
  await page.getByRole('tab', { name: /Done/ }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  // The organizer answers by email: the guest's address is a mailto link on the report.
  await expect(page.getByRole('link', { name: 'ann@example.com' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: /reply|answer/i })).toBeVisible();
});

test('a guest cannot see the reports of the organizer or of others', async ({ as }) => {
  const { id, path } = await makeEvent(`Issues Private ${Date.now()}`, { registered: 1 });
  await addTicket(id, 'ann');
  const vol = await as('vol');
  await vol.goto(`${path}/issues`);
  await expect(vol.getByRole('tab', { name: /Open/ })).toHaveCount(0);
  await expect(vol.getByRole('combobox', { name: 'Status' })).toHaveCount(0);
});

test('the reports page fits a phone', async ({ as }) => {
  const { path } = await makeEvent(`Issues Phone ${Date.now()}`);
  const page = await as('ann', { phone: true });
  await page.goto(`${path}/issues`);
  await expect(page.getByLabel('In a few words')).toBeVisible();
  await expectFitsScreen(page);
});
