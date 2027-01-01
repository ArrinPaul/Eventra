import { expect, expectFitsScreen, latestEmail, test } from '../test';
import { emailOf } from '../people';
import { addTicket, makeEvent } from './helpers';

const updatesPage = (path: string) => `${path}/updates`;

test('an organizer publishes an update without email, and it shows on the event page', async ({ as }) => {
  const { path } = await makeEvent(`Updates Publish ${Date.now()}`);
  const page = await as('org');
  await page.goto(updatesPage(path));
  const title = `Doors moved ${Date.now()}`;
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Kind', { exact: true }).click();
  await page.getByRole('option', { name: 'New place' }).click();
  await page.getByLabel('Text').fill('Doors now open at the side entrance.');
  await page.getByLabel('Also email everyone who registered').click();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('Update is on the event page').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('New place, ').first()).toBeVisible();
  const visitor = await as(null);
  await visitor.goto(path);
  await expect(visitor.getByText(title).first()).toBeVisible();
});

test('an update is emailed to the people who registered', async ({ as }) => {
  const { id, path } = await makeEvent(`Updates Email ${Date.now()}`, { registered: 1 });
  await addTicket(id, 'ann');
  const page = await as('org');
  await page.goto(updatesPage(path));
  const title = `Time change ${Date.now()}`;
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Text').fill('We start fifteen minutes later.');
  await page.getByRole('button', { name: 'Publish and email' }).click();
  await expect(page.getByText('Update sent by email').first()).toBeVisible();
  // The newest mail to Ana is the one just sent, so its text must carry the title.
  const mail = await latestEmail(emailOf('ann'));
  expect(mail.html).toContain(title);
});

test('publish stays off until both title and text are written', async ({ as }) => {
  const { path } = await makeEvent(`Updates Wrong ${Date.now()}`);
  const page = await as('org');
  await page.goto(updatesPage(path));
  await page.getByLabel('Title').fill('Only a title');
  await expect(page.getByRole('button', { name: 'Publish and email' })).toBeDisabled();
});

test('an update can be deleted and it is gone after a reload', async ({ as }) => {
  const { path } = await makeEvent(`Updates Delete ${Date.now()}`);
  const page = await as('org');
  await page.goto(updatesPage(path));
  const title = `Wrong update ${Date.now()}`;
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Text').fill('This one was posted by mistake.');
  await page.getByLabel('Also email everyone who registered').click();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
});

test('someone who is not an organizer cannot write an update', async ({ as }) => {
  const { path } = await makeEvent(`Updates Private ${Date.now()}`);
  const ann = await as('ann');
  await ann.goto(updatesPage(path));
  await expect(ann.getByRole('button', { name: /Publish/ })).toHaveCount(0);
});

test('the update page fits a phone', async ({ as }) => {
  const { path } = await makeEvent(`Updates Phone ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto(updatesPage(path));
  await expect(page.getByLabel('Title')).toBeVisible();
  await expectFitsScreen(page);
});
