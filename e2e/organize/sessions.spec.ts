import { expect, expectFitsScreen, test } from '../test';
import { makeEvent } from './helpers';
import type { Page } from '@playwright/test';

async function addSession(page: Page, o: { title: string; from: string; to: string; track?: string; kind?: string; speaker?: string }) {
  await page.getByRole('button', { name: 'Add a session' }).click();
  await page.getByLabel('Title').fill(o.title);
  await page.getByLabel('From').fill(o.from);
  await page.getByLabel('To').fill(o.to);
  if (o.kind) {
    await page.getByLabel('Kind', { exact: true }).click();
    await page.getByRole('option', { name: o.kind }).click();
  }
  if (o.speaker) await page.getByLabel('Speaker', { exact: true }).fill(o.speaker);
  if (o.track) await page.getByLabel('Track').fill(o.track);
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
}

const agenda = (eventId: string) => `/organizer/agenda?eventId=${eventId}`;

test('an organizer adds a session with kind and speaker, and it is listed after a reload', async ({ as }) => {
  const { id } = await makeEvent(`Sessions Add ${Date.now()}`);
  const page = await as('org');
  await page.goto(agenda(id));
  const title = `Opening keynote ${Date.now()}`;
  await addSession(page, { title, from: '10:00', to: '11:00', kind: 'Keynote', speaker: 'Priya Raman' });
  await expect(page.getByText('Session added').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('10:00 to 11:00').first()).toBeVisible();
  await expect(page.getByText(/Keynote, Priya Raman/).first()).toBeVisible();
});

test('a session that ends before it starts is refused', async ({ as }) => {
  const { id } = await makeEvent(`Sessions Times ${Date.now()}`);
  const page = await as('org');
  await page.goto(agenda(id));
  await addSession(page, { title: 'Backwards talk', from: '12:00', to: '11:00' });
  await expect(page.getByText('Check the times').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Backwards talk' })).toHaveCount(0);
});

test('a session in the same track cannot overlap another one', async ({ as }) => {
  const { id } = await makeEvent(`Sessions Overlap ${Date.now()}`);
  const page = await as('org');
  await page.goto(agenda(id));
  await addSession(page, { title: 'First slot', from: '09:00', to: '10:00', track: 'Main stage' });
  await expect(page.getByText('Session added').first()).toBeVisible();
  await addSession(page, { title: 'Clashing slot', from: '09:30', to: '10:30', track: 'Main stage' });
  await expect(page.getByText('The session was not saved').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Clashing slot' })).toHaveCount(0);
});

test('sessions in different tracks may run at the same time', async ({ as }) => {
  const { id } = await makeEvent(`Sessions Tracks ${Date.now()}`);
  const page = await as('org');
  await page.goto(agenda(id));
  await addSession(page, { title: 'Room A talk', from: '13:00', to: '14:00', track: 'Room A' });
  await expect(page.getByText('Session added').first()).toBeVisible();
  await addSession(page, { title: 'Room B talk', from: '13:00', to: '14:00', track: 'Room B' });
  await expect(page.getByText('Session added').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Room B talk' })).toBeVisible();
});

test('a session can be edited, and the change is kept', async ({ as }) => {
  const { id } = await makeEvent(`Sessions Edit ${Date.now()}`);
  const page = await as('org');
  await page.goto(agenda(id));
  await addSession(page, { title: 'Old title', from: '15:00', to: '16:00' });
  await expect(page.getByRole('heading', { name: 'Old title' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).first().click();
  await page.getByLabel('Title').fill('New title');
  await page.getByLabel('To').fill('16:30');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Session saved').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'New title' })).toBeVisible();
  await expect(page.getByText('15:00 to 16:30').first()).toBeVisible();
});

test('a session can be deleted and it does not come back', async ({ as }) => {
  const { id } = await makeEvent(`Sessions Delete ${Date.now()}`);
  const page = await as('org');
  await page.goto(agenda(id));
  const title = `Gone talk ${Date.now()}`;
  await addSession(page, { title, from: '17:00', to: '17:30' });
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
});

test('a session shows on the event page for guests', async ({ as }) => {
  const { id, path } = await makeEvent(`Sessions Public ${Date.now()}`);
  const page = await as('org');
  await page.goto(agenda(id));
  const title = `Public talk ${Date.now()}`;
  await addSession(page, { title, from: '11:00', to: '12:00', speaker: 'Leo Marchetti' });
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  const visitor = await as(null);
  await visitor.goto(path);
  await visitor.getByRole('tab', { name: 'Agenda' }).click();
  await expect(visitor.getByText(title).first()).toBeVisible();
  await expect(visitor.getByText('Leo Marchetti').first()).toBeVisible();
});

test('someone who is not an organizer cannot add sessions', async ({ as }) => {
  const { id } = await makeEvent(`Sessions Private ${Date.now()}`);
  const ann = await as('ann');
  await ann.goto(agenda(id));
  await expect(ann.getByRole('button', { name: 'Add a session' })).toHaveCount(0);
});

test('the agenda fits a phone', async ({ as }) => {
  const { id } = await makeEvent(`Sessions Phone ${Date.now()}`);
  const page = await as('org', { phone: true });
  await page.goto(agenda(id));
  await expect(page.getByRole('button', { name: 'Add a session' })).toBeVisible();
  await expectFitsScreen(page);
});
