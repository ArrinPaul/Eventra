import { expect, expectFitsScreen, test } from '../test';
import { newEvent } from './events';

const H = 3_600_000;
const D = 24 * H;
const RUST = 'Rust for Backend Teams'; // Workshop, in six days
const JAZZ = 'Riverside Jazz Evening'; // Social, in three days

test('a visitor sees live events, and never drafts or finished ones', async ({ as }) => {
  const page = await as(null);
  await page.goto('/explore');
  await expect(page.getByRole('heading', { name: /What.s on/ })).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(RUST) })).toBeVisible();
  await expect(page.getByText('Alumni Career Fair')).toHaveCount(0);
  await expect(page.getByText('Climate Data Panel')).toHaveCount(0);
});

test('the Calendar link is only offered to people who are signed in', async ({ as }) => {
  const visitor = await as(null);
  await visitor.goto('/explore');
  await expect(visitor.getByRole('link', { name: 'Calendar', exact: true })).toHaveCount(0);
  const ann = await as('ann');
  await ann.goto('/explore');
  await ann.getByRole('link', { name: 'Calendar', exact: true }).click();
  await expect(ann).toHaveURL(/\/calendar/);
});

test('search finds events by name and narrows the list', async ({ as }) => {
  const page = await as(null);
  await page.goto('/explore');
  await page.getByRole('searchbox', { name: 'Search events' }).fill('Rust');
  await expect(page.getByRole('link', { name: new RegExp(RUST) })).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(JAZZ) })).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Search events' }).fill('');
  await expect(page.getByRole('link', { name: new RegExp(JAZZ) })).toBeVisible();
});

test('a search with no match shows the empty state, and Clear filters brings the list back', async ({ as }) => {
  const page = await as(null);
  await page.goto('/explore');
  await page.getByRole('searchbox', { name: 'Search events' }).fill('zzqx no such event');
  await expect(page.getByText('No events match').first()).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('link', { name: new RegExp(JAZZ) })).toBeVisible();
});

test('characters with a special meaning are searched as plain text', async ({ as }) => {
  const page = await as(null);
  await page.goto('/explore');
  for (const term of ['%', '_', "'", '"', '<script>alert(1)</script>']) {
    await page.getByRole('searchbox', { name: 'Search events' }).fill(term);
    await expect(page.getByText('No events match'), `search for ${term}`).toBeVisible();
  }
});

test('the Where filter separates in-person and online events', async ({ as }) => {
  const online = await newEvent({ type: 'virtual', title: 'QA online talk' });
  const page = await as(null);
  await page.goto('/explore');
  await page.getByRole('combobox', { name: 'Where' }).click();
  await page.getByRole('option', { name: 'Online', exact: true }).click();
  await expect(page.getByRole('link', { name: new RegExp(online.title) })).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(RUST) })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Where' }).click();
  await page.getByRole('option', { name: 'In person', exact: true }).click();
  await expect(page.getByRole('link', { name: new RegExp(online.title) })).toHaveCount(0);
  await expect(page.getByRole('link', { name: new RegExp(RUST) })).toBeVisible();
});

test('the What filter keeps only one category', async ({ as }) => {
  const page = await as(null);
  await page.goto('/explore');
  await page.getByRole('combobox', { name: 'What' }).click();
  await page.getByRole('option', { name: 'Workshop', exact: true }).click();
  await expect(page.getByRole('link', { name: new RegExp(RUST) })).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(JAZZ) })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'What' }).click();
  await page.getByRole('option', { name: 'All types', exact: true }).click();
  await expect(page.getByRole('link', { name: new RegExp(JAZZ) })).toBeVisible();
});

test('the day choices show only events in that time', async ({ as }) => {
  const soon = await newEvent({ title: 'QA starts soon', startDate: new Date(Date.now() + 2 * H), endDate: new Date(Date.now() + 5 * H) });
  const page = await as(null);
  await page.goto('/explore');
  const pick = async (label: string) => {
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(page.getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-pressed', 'true');
  };
  // Events made by other tests fill the first page, so each one is looked for by name.
  const shows = async (title: string, count: 0 | 1) => {
    await page.getByRole('searchbox', { name: 'Search events' }).fill(title);
    const link = page.getByRole('link', { name: new RegExp(title) });
    if (count) await expect(link.first()).toBeVisible();
    else await expect(page.getByText('No events match').first()).toBeVisible();
  };
  await pick('Next 24 hours');
  await shows(soon.title, 1);
  await shows(RUST, 0);
  await pick('Next 7 days');
  await shows(RUST, 1);
  await shows('Campus Hackathon', 0);
  await pick('Next month');
  await shows('Campus Hackathon', 1);
  await pick('Any day');
  await shows('Campus Hackathon', 1);
});

test('a long list loads in pages with Show more', async ({ as }) => {
  for (let i = 0; i < 13; i++) await newEvent({ title: `QA later ${i}`, startDate: new Date(Date.now() + 300 * D + i * H), endDate: new Date(Date.now() + 300 * D + i * H + H) });
  const page = await as(null);
  await page.goto('/explore');
  const more = page.getByRole('button', { name: 'Show more' });
  await expect(more).toBeVisible();
  // Events from other tests make more than two pages, so press until the list ends.
  await expect(async () => {
    if (await more.isVisible()) await more.click();
    await expect(page.getByRole('button', { name: /^(Show more|Loading)$/ })).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.getByRole('link', { name: /QA later 12/ })).toBeVisible();
});

test('drafts, private events and finished events are never found by search', async ({ as }) => {
  await newEvent({ title: 'QA secret draft', status: 'draft' });
  await newEvent({ title: 'QA secret private', visibility: 'private' });
  for (const who of ['ann', 'org'] as const) {
    const page = await as(who);
    await page.goto('/explore');
    for (const term of ['QA secret', 'Alumni Career Fair', 'Climate Data']) {
      await page.getByRole('searchbox', { name: 'Search events' }).fill(term);
      await expect(page.getByText('No events match'), `${who} searching ${term}`).toBeVisible();
    }
  }
});

test('an event card opens its event', async ({ as }) => {
  const page = await as(null);
  await page.goto('/explore');
  await page.getByRole('link', { name: new RegExp(RUST) }).click();
  await expect(page).toHaveURL(/\/events\/00000000-0000-4000-8000-000000000001/);
});

test('the list fits a phone', async ({ as }) => {
  const page = await as(null, { phone: true });
  await page.goto('/explore');
  await expect(page.getByRole('searchbox', { name: 'Search events' })).toBeVisible();
  await expectFitsScreen(page);
});
