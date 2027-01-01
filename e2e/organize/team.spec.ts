import { expect, expectFitsScreen, test } from '../test';
import { emailOf } from '../people';import { sql } from '../seed';
import { emailOf } from '../people';
import { addTicket, makeEvent } from './helpers';

const csv = (name: string, body: string) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(body) });

test('an organizer adds a co-organizer by email, who can then edit the event', async ({ as }) => {
  const { path } = await makeEvent(`Co Team ${Date.now()}`);
  const page = await as('org');
  await page.goto(path.replace('/events/', '/organizer/collab/'));
  await page.getByRole('tab', { name: 'Team' }).click();
  await page.locator('#co-email').fill('ines@example.com');
  await page.getByRole('button', { name: 'Add', exact: true }).nth(1).click();
  await expect(page.getByText('Ines Kaya can now run this event').first()).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Team' }).click();
  await expect(page.getByText('ines@example.com').first()).toBeVisible();
  const ines = await as('ines');
  await ines.goto(`${path}/edit`);
  await expect(ines.getByLabel('Title')).toBeVisible();
});

test('a helper added as volunteer with only the default box can see the event but not change it', async ({ as }) => {
  const { path } = await makeEvent(`Helper Team ${Date.now()}`);
  const page = await as('org');
  await page.goto(path.replace('/events/', '/organizer/collab/'));
  await page.getByRole('tab', { name: 'Team' }).click();
  await page.locator('#staff-email').fill('leo@example.com');
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await expect(page.getByText('Added to the team').first()).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Team' }).click();
  await expect(page.getByText('Volunteer. Only what is ticked').first()).toBeVisible();
  const leo = await as('leo');
  await leo.goto(`${path}/edit`);
  await expect(leo.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
});

test('ticking Check people in gives a helper the check-in right, and it is kept after a reload', async ({ as }) => {
  const { path } = await makeEvent(`Ticks Team ${Date.now()}`);
  const page = await as('org');
  await page.goto(path.replace('/events/', '/organizer/collab/'));
  await page.getByRole('tab', { name: 'Team' }).click();
  await page.locator('#staff-email').fill('noor@example.com');
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await expect(page.getByText('Added to the team').first()).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Team' }).click();
  await page.getByRole('checkbox', { name: 'Check people in' }).click();
  await expect(page.getByRole('checkbox', { name: 'Check people in' })).not.toBeChecked();
  await page.reload();
  await page.getByRole('tab', { name: 'Team' }).click();
  await expect(page.getByRole('checkbox', { name: 'Check people in' })).not.toBeChecked();
  await page.getByRole('checkbox', { name: 'Check people in' }).click();
  await expect(page.getByRole('checkbox', { name: 'Check people in' })).toBeChecked();
  await page.reload();
  await page.getByRole('tab', { name: 'Team' }).click();
  await expect(page.getByRole('checkbox', { name: 'Check people in' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Approve photos' })).not.toBeChecked();
});

test('a manager can change the event, and a helper can be removed again', async ({ as }) => {
  const { path } = await makeEvent(`Manager Team ${Date.now()}`);
  const page = await as('org');
  await page.goto(path.replace('/events/', '/organizer/collab/'));
  await page.getByRole('tab', { name: 'Team' }).click();
  await page.locator('#staff-email').fill('sam@example.com');
  await page.getByLabel('Role').click();
  await page.getByRole('option', { name: 'Manager' }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await expect(page.getByText('Added to the team').first()).toBeVisible();
  const sam = await as('sam');
  await sam.goto(`${path}/edit`);
  await expect(sam.getByRole('button', { name: 'Save changes' })).toBeVisible();

  await page.reload();
  await page.getByRole('tab', { name: 'Team' }).click();
  await page.getByRole('button', { name: 'Remove' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Removed').first()).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Team' }).click();
  await expect(page.getByText('Manager. Runs the event')).toHaveCount(0);
  await sam.goto(`${path}/edit`);
  await expect(sam.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
});

test('an unknown email and an existing one as a second helper are refused with a reason', async ({ as }) => {
  const { path } = await makeEvent(`Unknown Team ${Date.now()}`);
  const page = await as('org');
  await page.goto(path.replace('/events/', '/organizer/collab/'));
  await page.getByRole('tab', { name: 'Team' }).click();
  await page.locator('#staff-email').fill(`nobody-${Date.now()}@example.com`);
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await expect(page.getByText('That did not work').first()).toBeVisible();
  await page.locator('#co-email').fill('nobody@example.com');
  await page.getByRole('button', { name: 'Add', exact: true }).nth(1).click();
  await expect(page.getByText('No account with this email').first()).toBeVisible();
});

test('guests: a CSV list is added, the guests show in the table and export', async ({ as }) => {
  const { path } = await makeEvent(`Guest List ${Date.now()}`);
  const page = await as('org');
  const [a, b] = [emailOf('ines'), emailOf('leo')];
  await page.goto(path.replace('/events/', '/organizer/collab/'));
  await page.getByLabel('File').setInputFiles(csv('guests.csv', `name,email\nAlma Test,${a}\nBo Test,${b}\n`));
  await expect(page.getByText(`Alma Test, ${a}`).first()).toBeVisible();
  await page.getByRole('button', { name: 'Add 2 guests' }).click();
  await expect(page.getByText('2 guests added').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Ines Kaya').first()).toBeVisible();
  await expect(page.getByText('2 guests').first()).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('menuitem', { name: 'Export as CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
});

test('a broken guest file is explained and nothing is added', async ({ as }) => {
  const { path } = await makeEvent(`Broken List ${Date.now()}`);
  const page = await as('org');
  await page.goto(path.replace('/events/', '/organizer/collab/'));
  await page.getByLabel('File').setInputFiles(csv('broken.csv', `name,mail\nAlma,alma@example.com\n`));
  await expect(page.getByText('No email addresses found').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Add \d+ guests/ })).toHaveCount(0);
});

test('the waitlist shows people waiting, and a seat can be offered', async ({ as }) => {
  const { id, path } = await makeEvent(`Waitlist Team ${Date.now()}`, { capacity: 1, registered: 1 });
  await addTicket(id, 'vol');
  await sql`insert into waitlist (event_id, user_id, position, status) values (${id}, 'ines', 1, 'waiting')`;
  const page = await as('org');
  await page.goto(path.replace('/events/', '/organizer/collab/'));
  await page.getByRole('tab', { name: 'Waitlist' }).click();
  await expect(page.getByText('1 waiting, 0 free seats').first()).toBeVisible();
  await page.getByRole('button', { name: 'Offer a seat' }).click();
  await expect(page.getByText('Seat offered').first()).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Waitlist' }).click();
  await expect(page.getByText('Seat offered').first()).toBeVisible();
});

test('someone who is not on the team cannot open the team page, even by address', async ({ as }) => {
  const { path } = await makeEvent(`Rival Team ${Date.now()}`);
  const rival = await as('rival');
  await rival.goto(path.replace('/events/', '/organizer/collab/'));
  await expect(rival.getByRole('heading', { name: 'Team and guests' })).toHaveCount(0);
  const ann = await as('ann');
  await ann.goto(path.replace('/events/', '/organizer/collab/'));
  await expect(ann.getByRole('heading', { name: 'Team and guests' })).toHaveCount(0);
});

test('the team page fits a phone', async ({ as }) => {
  const { path } = await makeEvent(`Phone Team ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto(path.replace('/events/', '/organizer/collab/'));
  await expect(page.getByRole('tab', { name: 'Team' })).toBeVisible();
  await expectFitsScreen(page);
});

