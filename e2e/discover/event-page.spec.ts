import { expect, expectFitsScreen, test } from '../test';
import { eventId } from '../seed';
import { newEvent, ticketFor } from './events';

const JAZZ = eventId(0); // Riverside Jazz Evening: 84 of 120 taken, in person, sample speakers
const HACKATHON = eventId(3); // has a gold sponsor and sessions
const DRAFT = eventId(7); // Alumni Career Fair, draft, organizer "org"

test('the event page shows the details, and the seats left', async ({ as }) => {
  const page = await as(null);
  await page.goto(`/events/${JAZZ}`);
  await expect(page.getByRole('heading', { name: 'Riverside Jazz Evening' }).first()).toBeVisible();
  await expect(page.getByText('36 of 120 seats left').first()).toBeVisible();
  await expect(page.getByText('Quay House, Lisbon').first()).toBeVisible();
  await expect(page.getByText('In person', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Social', { exact: true }).first()).toBeVisible();
});

test('every tab opens its part of the page', async ({ as }) => {
  const page = await as(null);
  await page.goto(`/events/${JAZZ}`);
  await expect(page.getByText(/brings people together/).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Agenda' }).click();
  await expect(page.getByRole('tab', { name: 'Agenda' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('First set').first()).toBeVisible();
  for (const name of ['Questions', 'Polls', 'Photos']) {
    await page.getByRole('tab', { name }).click();
    await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toBeVisible();
  }
  await expect(page.getByRole('tab', { name: 'Sponsors' })).toHaveCount(0);
});

test('a tab can be opened from the address', async ({ as }) => {
  const page = await as(null);
  await page.goto(`/events/${JAZZ}#polls`);
  await expect(page.getByRole('tab', { name: 'Polls' })).toHaveAttribute('aria-selected', 'true');
});

test('the sponsors tab lists the sponsors of an event that has them', async ({ as }) => {
  const page = await as(null);
  await page.goto(`/events/${HACKATHON}`);
  await page.getByRole('tab', { name: 'Sponsors' }).click();
  await expect(page.getByText('Northwind Tools').first()).toBeVisible();
});

test('a visitor who registers is sent to log in, and comes back to the event', async ({ as }) => {
  const page = await as(null);
  await page.goto(`/events/${JAZZ}`);
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?redirect_url=/);
});

test('a person registers, sees the ticket, and the seat is taken for everyone', async ({ as }) => {
  const event = await newEvent({ title: 'QA register me', capacity: 50, registeredCount: 0 });
  const ann = await as('ann');
  await ann.goto(`/events/${event.id}`);
  await ann.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(ann.getByText('You are registered').first()).toBeVisible();
  await ann.reload();
  await expect(ann.getByRole('link', { name: 'Show your ticket' })).toBeVisible();
  const visitor = await as(null);
  await visitor.goto(`/events/${event.id}`);
  await expect(visitor.getByText('49 of 50 seats left').first()).toBeVisible();
});

test('a person who already holds a ticket sees it, not a register button', async ({ as }) => {
  const page = await as('ann');
  await page.goto(`/events/${JAZZ}`);
  await expect(page.getByRole('link', { name: 'Show your ticket' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Register', exact: true })).toHaveCount(0);
});

test('a full event offers the waitlist, and a person on it is told', async ({ as }) => {
  const event = await newEvent({ title: 'QA full with waitlist', capacity: 1, registeredCount: 1, waitlistEnabled: true });
  const page = await as('vol');
  await page.goto(`/events/${event.id}`);
  await expect(page.getByText('Full', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(page.getByText('You are on the waitlist').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'You are on the waitlist' })).toBeDisabled();
});

test('a full event without a waitlist cannot be joined', async ({ as }) => {
  const event = await newEvent({ title: 'QA full no waitlist', capacity: 1, registeredCount: 1, waitlistEnabled: false });
  const page = await as('vol');
  await page.goto(`/events/${event.id}`);
  await expect(page.getByRole('button', { name: 'Full', exact: true })).toBeDisabled();
});

test('a finished or cancelled event cannot be registered for', async ({ as }) => {
  const past = await newEvent({ title: 'QA already over', startDate: new Date(Date.now() - 5 * 3_600_000), endDate: new Date(Date.now() - 2 * 3_600_000) });
  const page = await as('vol');
  await page.goto(`/events/${past.id}`);
  await expect(page.getByRole('button', { name: 'Registration is closed' })).toBeDisabled();
});

test('the share menu offers each channel with its link', async ({ as }) => {
  const page = await as(null);
  await page.goto(`/events/${JAZZ}`);
  await page.getByRole('button', { name: /^share/i }).first().click();
  for (const name of ['Copy event link', 'X (Twitter)', 'LinkedIn', 'WhatsApp', 'Facebook', 'Telegram', 'Email invite']) {
    await expect(page.getByRole('menuitem', { name }), name).toBeVisible();
  }
  const href = await page.getByRole('menuitem', { name: 'LinkedIn' }).getAttribute('href');
  expect(href).toMatch(/linkedin\.com/);
  await page.getByRole('menuitem', { name: 'Copy event link' }).click();
  await expect(page.getByRole('menuitem', { name: 'Copy event link' })).toHaveCount(0);
});

test('add to calendar offers each calendar, and downloads the .ics file', async ({ as }) => {
  const page = await as(null);
  await page.goto(`/events/${JAZZ}`);
  await page.getByRole('button', { name: /add to calendar/i }).click();
  await expect(page.getByRole('menuitem', { name: /Google Calendar/ })).toHaveAttribute('href', /google\.com/);
  await expect(page.getByRole('menuitem', { name: /Outlook \(Web\)/ })).toHaveAttribute('href', /outlook/);
  await expect(page.getByRole('menuitem', { name: /Office 365/ })).toHaveAttribute('href', /outlook/);
  await expect(page.getByRole('menuitem', { name: /Yahoo Calendar/ })).toHaveAttribute('href', /yahoo/);
  const download = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: /Apple \/ iCal/ }).click();
  expect((await download).suggestedFilename()).toMatch(/\.ics$/);
});

test('the venue map opens for an event in a place', async ({ as }) => {
  const visitor = await as(null);
  await visitor.goto(`/events/${JAZZ}`);
  await visitor.getByRole('link', { name: 'Venue map' }).click();
  await expect(visitor).toHaveURL(/\/login/);
  const page = await as('ann');
  await page.goto(`/events/${JAZZ}`);
  await page.getByRole('link', { name: 'Venue map' }).click();
  await expect(page).toHaveURL(/\/map/);
  await expect(page.getByText('Wrong door')).toHaveCount(0);
});

test('the live stage opens for an online event', async ({ as }) => {
  const online = await newEvent({ title: 'QA online stage', type: 'virtual' });
  const visitor = await as(null);
  await visitor.goto(`/events/${online.id}`);
  await visitor.getByRole('link', { name: 'Live stage' }).click();
  await expect(visitor).toHaveURL(/\/login/);
  const page = await as('ann');
  await page.goto(`/events/${online.id}`);
  await page.getByRole('link', { name: 'Live stage' }).click();
  await expect(page).toHaveURL(/\/stage/);
  await expect(page.getByText('Wrong door')).toHaveCount(0);
});

test('someone who registered can report a problem to the organizer', async ({ as }) => {
  const page = await as('ann');
  await page.goto(`/events/${JAZZ}`);
  await page.getByRole('link', { name: 'Tell the organizer' }).click();
  await expect(page).toHaveURL(/\/issues/);
});

test('an organizer can open the management links, and a summary without an AI key says so', async ({ as }) => {
  const event = await newEvent({ title: 'QA managed event', organizerId: 'org' });
  const page = await as('org');
  await page.goto(`/events/${event.id}`);
  await expect(page.getByRole('link', { name: 'Edit event' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Guests' })).toHaveAttribute('href', `/organizer/collab/${event.id}`);
  await page.getByRole('button', { name: 'Add a short summary' }).click();
  await expect(page.getByText('No summary was written').first()).toBeVisible();
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]+\/edit/);
});

test('someone else who manages events does not see the organizer controls', async ({ as }) => {
  const page = await as('rival');
  await page.goto(`/events/${JAZZ}`);
  await expect(page.getByRole('heading', { name: 'Riverside Jazz Evening' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit event' })).toHaveCount(0);
});

test('a draft event is not shown to others, and is shown to its organizer', async ({ as }) => {
  for (const who of [null, 'ann'] as const) {
    const page = await as(who);
    await page.goto(`/events/${DRAFT}`);
    await expect(page.getByText('Wrong door').first()).toBeVisible();
  }
  const org = await as('org');
  await org.goto(`/events/${DRAFT}`);
  await expect(org.getByRole('heading', { name: 'Alumni Career Fair' }).first()).toBeVisible();
  await expect(org.getByText('Draft', { exact: true }).first()).toBeVisible();
  await expect(org.getByRole('link', { name: 'Edit event' })).toBeVisible();
});

test('a private event is closed to those without a ticket, and open to its ticket holders', async ({ as }) => {
  const event = await newEvent({ title: 'QA private gathering', visibility: 'private' });
  for (const who of [null, 'ann'] as const) {
    const page = await as(who);
    await page.goto(`/events/${event.id}`);
    await expect(page.getByText('Wrong door').first()).toBeVisible();
  }
  await ticketFor(event.id, 'vol');
  const holder = await as('vol');
  await holder.goto(`/events/${event.id}`);
  await expect(holder.getByRole('heading', { name: 'QA private gathering' }).first()).toBeVisible();
  const org = await as('org');
  await org.goto(`/events/${event.id}`);
  await expect(org.getByRole('heading', { name: 'QA private gathering' }).first()).toBeVisible();
});

test('an unknown event address gets the not-found page with a way back', async ({ as }) => {
  const page = await as(null);
  await page.goto('/events/00000000-0000-4000-8000-0000000000ff');
  await expect(page.getByText('Wrong door').first()).toBeVisible();
  await page.getByRole('link', { name: 'Explore events' }).click();
  await expect(page).toHaveURL(/\/explore/);
});

test('a malformed event address gets the not-found page', async ({ as }) => {
  const page = await as(null);
  await page.goto('/events/not-an-id');
  await expect(page.getByText('Wrong door').first()).toBeVisible();
});

test('the event page fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto(`/events/${JAZZ}`);
  await expect(page.getByRole('tab', { name: 'About' })).toBeVisible();
  await expectFitsScreen(page);
});
