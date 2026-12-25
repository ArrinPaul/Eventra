import { createHmac } from 'crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';

const session = vi.hoisted(() => ({ userId: null as string | null }));
const sendBulkEmail = vi.hoisted(() => vi.fn(async (list: { to: string }[]) => ({ sent: list.length, failed: 0 })));
const fetchPublicPage = vi.hoisted(() => vi.fn(async (_url: string, _init: RequestInit) => new Response('ok')));

vi.mock('@/lib/db', async () => (await import('@/test/db')).createTestDb());
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/better-auth', () => ({ authServer: { api: { getSession: async () => (session.userId ? { user: { id: session.userId } } : null) } } }));
vi.mock('@/lib/ai', () => ({}));
vi.mock('@/lib/public-url', () => ({ fetchPublicPage }));
vi.mock('@/core/services/email', () => ({ sendBulkEmail, constructAnnouncementEmail: () => ({ subject: 's', html: '' }) }));

import * as dbModule from '@/lib/db';
import { events, posts, tickets, users } from '@/lib/db/schema';
import { runEventLifecycleSync } from '@/lib/event-lifecycle';
import { deliverWebhooks } from '@/lib/webhooks';
import { getPlatformAnalytics } from './analytics';
import { getChallenges, joinChallenge } from './challenges';
import { getPredictiveAttendance } from './event-insights';
import { getNetworkingSnapshot } from './networking';
import { createWebhook, listWebhooks } from './organizer-tools';
import { getAttendeeExport } from './registrations';
import { getSavedEvents, toggleSavedEvent } from './saved-events';
import { getPreferences, savePreferences } from './users';

const { db } = dbModule as unknown as Awaited<ReturnType<typeof import('@/test/db').createTestDb>>;
const as = <T>(userId: string | null, run: () => Promise<T>) => {
  session.userId = userId;
  return run();
};
const HOUR = 3_600_000;

let n = 0;
const makeEvent = async (values: Partial<typeof events.$inferInsert> = {}) => {
  const [event] = await db
    .insert(events)
    .values({ slug: `e${n++}`, title: 'Event', description: 'd', category: 'c', location: {}, capacity: 10, organizerId: 'org', status: 'published', startDate: new Date(Date.now() + 5 * HOUR), endDate: new Date(Date.now() + 9 * HOUR), ...values })
    .returning();
  return event;
};
const makeTicket = (eventId: string, userId: string, status = 'confirmed') =>
  db.insert(tickets).values({ eventId, userId, ticketNumber: `TKT-${n++}`, price: '0', status });

beforeAll(async () => {
  await db.insert(users).values(
    [['admin', 'admin', null], ['org', 'organizer', 'India'], ['ann', 'attendee', 'india '], ['bob', 'attendee', 'Kenya']].map(([id, role, country]) => ({
      id: id!, role: role!, country, name: id, email: `${id}@x.test`,
    }))
  );
}, 60_000);

beforeEach(async () => {
  vi.clearAllMocks();
  await db.delete(tickets);
  await db.delete(events);
});

it('saves an event, removes it again, and hides it when it becomes a draft', async () => {
  const event = await makeEvent();
  expect(await as('ann', () => toggleSavedEvent(event.id))).toEqual({ saved: true });
  expect(await as('ann', () => getSavedEvents())).toMatchObject([{ id: event.id }]);
  await db.update(events).set({ status: 'draft' });
  expect(await as('ann', () => getSavedEvents())).toEqual([]);
  expect(await as('ann', () => toggleSavedEvent(event.id))).toEqual({ saved: false });
});

it('counts real challenge progress and pays the reward once', async () => {
  const xp = async () => (await db.query.users.findFirst({ where: eq(users.id, 'ann') }))!.xp;
  const find = async () => (await as('ann', () => getChallenges())).find((c) => c.id === 'c-post-5');
  expect(await as('ann', () => joinChallenge('made-up'))).toMatchObject({ success: false });
  await as('ann', () => joinChallenge('c-post-5'));
  await db.insert(posts).values([1, 2, 3].map(() => ({ content: 'x', authorId: 'ann' })));
  expect(await find()).toMatchObject({ joined: true, progress: 3, completed: false });

  await db.insert(posts).values([4, 5, 6].map(() => ({ content: 'x', authorId: 'ann' })));
  const before = await xp();
  await Promise.all([find(), find()]);
  expect(await find()).toMatchObject({ progress: 5, completed: true });
  expect(await xp()).toBe(before + 100);
});

describe('preferences', () => {
  it('stops reminders and hides the profile when switched off', async () => {
    const event = await makeEvent();
    await makeTicket(event.id, 'ann');
    await makeTicket(event.id, 'bob');
    expect(await as('ann', () => getPreferences())).toEqual({ email: true, eventReminders: true, publicProfile: true });
    await as('ann', () => savePreferences({ email: true, eventReminders: false, publicProfile: false }));

    await runEventLifecycleSync();
    expect(sendBulkEmail.mock.calls[0][0].map((m) => m.to)).toEqual(['bob@x.test']);
    expect((await as('bob', () => getNetworkingSnapshot())).publicUsers.map((u) => u.id)).not.toContain('ann');
  });
});

it('sends signed webhooks only for the chosen things', async () => {
  const event = await makeEvent();
  expect(await as('org', () => createWebhook({ eventId: event.id, url: 'http://x.test', events: ['event.cancelled'] }))).toMatchObject({ success: false });
  await as('org', () => createWebhook({ eventId: event.id, url: 'https://x.test/hook', events: ['registration.created'] }));
  const [{ secret }] = await as('org', () => listWebhooks(event.id));

  await deliverWebhooks(event.id, 'event.cancelled', {});
  expect(fetchPublicPage).not.toHaveBeenCalled();
  await deliverWebhooks(event.id, 'registration.created', { name: 'Ann' });
  const [url, init] = fetchPublicPage.mock.calls[0];
  expect(url).toBe('https://x.test/hook');
  expect(JSON.parse(init.body as string)).toMatchObject({ type: 'registration.created', eventId: event.id, data: { name: 'Ann' } });
  expect((init.headers as Record<string, string>)['X-Eventra-Signature']).toBe(`sha256=${createHmac('sha256', secret).update(init.body as string).digest('hex')}`);
});

it('predicts turnout from finished events, and admits when it cannot', async () => {
  const next = await makeEvent({ registeredCount: 40 });
  expect(await as('org', () => getPredictiveAttendance(next.id))).toMatchObject({ predictedTotal: 0, showRate: 0 });
  const done = await makeEvent({ status: 'completed' });
  await makeTicket(done.id, 'ann', 'checked-in');
  await makeTicket(done.id, 'bob', 'expired');
  expect(await as('org', () => getPredictiveAttendance(next.id))).toMatchObject({ predictedTotal: 20, showRate: 0.5 });
});

it('exports attendees to the organizer only, and counts real countries', async () => {
  const event = await makeEvent();
  await makeTicket(event.id, 'ann');
  expect(await as('org', () => getAttendeeExport(event.id))).toMatchObject([{ name: 'ann', email: 'ann@x.test', status: 'confirmed' }]);
  await expect(as('bob', () => getAttendeeExport(event.id))).rejects.toThrow('Unauthorized');
  expect((await as('admin', () => getPlatformAnalytics())).detailed.demographics.byCountry).toEqual({ India: 2, Kenya: 1 });
});
