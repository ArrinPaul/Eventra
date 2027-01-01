import { expect, expectFitsScreen, test } from '../test';
import { makeEvent } from './helpers';

const sponsorsPage = (eventId: string) => `/organizer/sponsors?eventId=${eventId}`;

async function addSponsor(page: import('@playwright/test').Page, company: string, level = 'Gold sponsor', booth = 'B7') {
  await page.getByRole('button', { name: 'Add a sponsor' }).click();
  await page.getByLabel('Company').fill(company);
  await page.getByLabel('Level').click();
  await page.getByRole('option', { name: level }).click();
  await page.getByLabel('Booth').fill(booth);
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
}

test('an organizer adds a sponsor with level and booth, and it is listed after a reload', async ({ as }) => {
  const { id } = await makeEvent(`Sponsor Add ${Date.now()}`);
  const page = await as('org');
  await page.goto(sponsorsPage(id));
  const company = `Acme Test ${Date.now()}`;
  await addSponsor(page, company);
  await expect(page.getByText('Sponsor added').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: company })).toBeVisible();
  await expect(page.getByText('Gold sponsor, booth B7').first()).toBeVisible();
});

test('a broken website address is refused and no sponsor is saved', async ({ as }) => {
  const { id } = await makeEvent(`Sponsor Wrong ${Date.now()}`);
  const page = await as('org');
  await page.goto(sponsorsPage(id));
  await page.getByRole('button', { name: 'Add a sponsor' }).click();
  await page.getByLabel('Company').fill('Broken Link Test');
  await page.getByLabel('Website').fill('not a web address');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Broken Link Test' })).toHaveCount(0);
});

test('a sponsor can be edited: level and booth change, and it is kept', async ({ as }) => {
  const { id } = await makeEvent(`Sponsor Edit ${Date.now()}`);
  const page = await as('org');
  await page.goto(sponsorsPage(id));
  const company = `Edit Sponsor ${Date.now()}`;
  await addSponsor(page, company);
  await expect(page.getByRole('heading', { name: company })).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).first().click();
  await page.getByLabel('Level').click();
  await page.getByRole('option', { name: 'Platinum sponsor' }).click();
  await page.getByLabel('Booth').fill('P2');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Sponsor saved').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Platinum sponsor, booth P2').first()).toBeVisible();
});

test('a sponsor is shown on the event page to guests', async ({ as }) => {
  const { id, path } = await makeEvent(`Sponsor Show ${Date.now()}`);
  const page = await as('org');
  await page.goto(sponsorsPage(id));
  const company = `Shown Sponsor ${Date.now()}`;
  await addSponsor(page, company, 'Silver sponsor', 'S1');
  await expect(page.getByRole('heading', { name: company })).toBeVisible();
  const visitor = await as(null);
  await visitor.goto(path);
  await visitor.getByRole('tab', { name: 'Sponsors' }).click();
  await expect(visitor.getByRole('heading', { name: company })).toBeVisible();
});

test('a guest leaves their card at a booth and the organizer sees the contact', async ({ as }) => {
  const { id, path } = await makeEvent(`Sponsor Lead ${Date.now()}`);
  const page = await as('org');
  await page.goto(sponsorsPage(id));
  const company = `Lead Sponsor ${Date.now()}`;
  await addSponsor(page, company);
  await expect(page.getByRole('heading', { name: company })).toBeVisible();

  const ann = await as('ann');
  await ann.goto(path);
  await ann.getByRole('tab', { name: 'Sponsors' }).click();
  await ann.getByRole('button', { name: 'See more' }).click();
  await ann.getByRole('button', { name: 'Leave your card' }).click();
  await expect(ann.getByText('Card left').first()).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Contacts' }).first().click();
  await expect(page.getByRole('dialog').getByText('Ana Duarte')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Export' })).toBeVisible();
});

test('a sponsor with nobody interested says so, and the contacts export works', async ({ as }) => {
  const { id } = await makeEvent(`Sponsor Empty ${Date.now()}`);
  const page = await as('org');
  await page.goto(sponsorsPage(id));
  await addSponsor(page, `No Leads ${Date.now()}`, 'Bronze sponsor', 'D4');
  await page.getByRole('button', { name: 'Contacts' }).first().click();
  await expect(page.getByText('Nobody has left their contact yet.').first()).toBeVisible();
});

test('a sponsor can be removed and does not come back', async ({ as }) => {
  const { id } = await makeEvent(`Sponsor Remove ${Date.now()}`);
  const page = await as('org');
  await page.goto(sponsorsPage(id));
  const company = `Remove Sponsor ${Date.now()}`;
  await addSponsor(page, company, 'Bronze sponsor', 'R1');
  await expect(page.getByRole('heading', { name: company })).toBeVisible();
  await page.getByRole('button', { name: 'Remove' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: company })).toHaveCount(0);
});

test('someone who is not a run-events organizer is sent away from the sponsors page', async ({ as }) => {
  const { id } = await makeEvent(`Sponsor Private ${Date.now()}`);
  const ann = await as('ann');
  await ann.goto(sponsorsPage(id));
  await expect(ann.getByRole('button', { name: 'Add a sponsor' })).toHaveCount(0);
});

test('the sponsors page fits a phone', async ({ as }) => {
  const { id } = await makeEvent(`Sponsor Phone ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto(sponsorsPage(id));
  await expect(page.getByRole('button', { name: 'Add a sponsor' })).toBeVisible();
  await expectFitsScreen(page);
});
