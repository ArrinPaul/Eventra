import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ userId: null as string | null }));
const sendNotification = vi.hoisted(() => vi.fn());
const pickEvents = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', async () => (await import('@/test/db')).createTestDb());
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/better-auth', () => ({ authServer: { api: { getSession: async () => (session.userId ? { user: { id: session.userId } } : null) } } }));
vi.mock('web-push', () => ({ sendNotification }));
vi.mock('@/lib/ai', () => ({
  generateEmbedding: async () => [],
  recommendationFlow: pickEvents,
  contentRecommendationFlow: async () => ({ recommendedContent: [] }),
  connectionRecommendationFlow: async () => ({ connections: [] }),
}));

import * as dbModule from '@/lib/db';
import { activityFeed, agendaSessions, events, pushSubscriptions, tickets, users } from '@/lib/db/schema';
import { getViewer } from '@/lib/auth';
import { push } from '@/lib/notify';
import { getSystemSettings, setUserBan, updateSystemSettings } from './admin';
import { getMyAgenda, toggleSessionBookmark } from './agenda';
import { getRecommendations } from './ai-recommendations';
import { createChatRoom } from './chat';
import { createPost } from './communities';
import { getEventById } from './events';
import { savePushSubscription } from './push';
import { getPreferences } from './users';

const { db } = dbModule as unknown as Awaited<ReturnType<typeof import('@/test/db').createTestDb>>;
const as = <T>(userId: string | null, run: () => Promise<T>) => {
  session.userId = userId;
  return run();
};
const DAY = 86_400_000;

let n = 0;
const makeEvent = async (values: Partial<typeof events.$inferInsert> = {}) => {
  const [event] = await db
    .insert(events)
    .values({ slug: `e${n++}`, title: 'Event', description: 'd', category: 'Design', location: {}, capacity: 10, organizerId: 'org', status: 'published', startDate: new Date(Date.now() + DAY), endDate: new Date(Date.now() + 2 * DAY), ...values })
    .returning();
  return event;
};
const makeTicket = (eventId: string, userId: string, status = 'confirmed') =>
  db.insert(tickets).values({ eventId, userId, ticketNumber: `TKT-${n++}`, price: '0', status });

beforeAll(async () => {
  await db.insert(users).values(
    [['admin', 'admin'], ['org', 'organizer'], ['ann', 'attendee'], ['bob', 'attendee']].map(([id, role]) => ({ id, role, name: id, email: `${id}@x.test`, interests: 'music, rust' }))
  );
}, 60_000);

beforeEach(async () => {
  vi.clearAllMocks();
  await db.delete(tickets);
  await db.delete(events);
  await db.delete(activityFeed);
});

describe('bans', () => {
  it('blocks the person everywhere until the ban is lifted', async () => {
    const event = await makeEvent();
    expect(await as('org', () => setUserBan('ann', 'x').catch((e) => e.message))).toContain('Unauthorized');
    expect(await as('admin', () => setUserBan('admin', 'x'))).toMatchObject({ success: false });
    expect(await as('admin', () => setUserBan('org', 'Spam'))).toMatchObject({ success: true });

    expect(await as('org', () => getViewer())).toMatchObject({ blocked: 'banned', banReason: 'Spam' });
    await expect(as('org', () => getPreferences())).rejects.toThrow('Unauthorized');
    expect(await as('ann', () => getEventById(event.id))).toBeNull();

    await as('admin', () => setUserBan('org', null));
    expect(await as('org', () => getPreferences())).toBeTruthy();
  });
});

describe('settings', () => {
  it('lets only admins in during maintenance', async () => {
    await as('admin', () => updateSystemSettings({ maintenanceMode: true }));
    await expect(as('ann', () => getPreferences())).rejects.toThrow('Unauthorized');
    expect(await as('admin', () => getSystemSettings())).toMatchObject({ maintenanceMode: true, chatEnabled: true });
    await as('admin', () => updateSystemSettings({ maintenanceMode: false }));
    expect(await as('ann', () => getPreferences())).toBeTruthy();
  });

  it('switches features off on the server', async () => {
    await as('admin', () => updateSystemSettings({ feedEnabled: false, chatEnabled: false }));
    expect(await as('ann', () => createPost({ content: 'hi' }))).toMatchObject({ success: false, error: expect.stringContaining('switched off') });
    await expect(as('ann', () => createChatRoom({ type: 'group', name: 'x' }))).rejects.toThrow('switched off');
  });
});

it('shows sessions of events with a ticket, and saves the plan', async () => {
  const [mine, other] = [await makeEvent(), await makeEvent()];
  await makeTicket(mine.id, 'ann');
  await makeTicket(other.id, 'ann', 'cancelled');
  const times = { startTime: new Date(Date.now() + DAY), endTime: new Date(Date.now() + DAY + 1000) };
  const [session1] = await db.insert(agendaSessions).values([{ eventId: mine.id, title: 'Rust in space', ...times }, { eventId: other.id, title: 'Hidden', ...times }]).returning();
  expect(await as('ann', () => getMyAgenda())).toMatchObject([{ title: 'Rust in space', isBookmarked: false, matches: 'rust' }]);
  await as('ann', () => toggleSessionBookmark(session1.id));
  expect(await as('ann', () => getMyAgenda())).toMatchObject([{ isBookmarked: true }]);
});

describe('push messages', () => {
  const device = (endpoint: string) => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } });

  it('accepts real push services only', async () => {
    for (const bad of ['https://169.254.169.254/x', 'https://evil.test/fcm.googleapis.com', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.test/x']) {
      await expect(as('ann', () => savePushSubscription(device(bad)))).rejects.toThrow();
    }
  });

  it('sends to the right person and forgets devices that are gone', async () => {
    Object.assign(process.env, { NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv', VAPID_SUBJECT: 'mailto:a@x.test' });
    await as('ann', () => savePushSubscription(device('https://fcm.googleapis.com/ann')));
    await as('bob', () => savePushSubscription(device('https://fcm.googleapis.com/bob')));
    sendNotification.mockRejectedValue({ statusCode: 410 });
    await push([{ userId: 'ann', title: 'Hi', message: 'm', type: 'info', link: '/tickets' }]);
    expect(sendNotification).toHaveBeenCalledOnce();
    expect(JSON.parse(sendNotification.mock.calls[0][1])).toEqual({ title: 'Hi', body: 'm', url: '/tickets' });
    expect((await db.select().from(pushSubscriptions)).map((d) => d.userId)).toEqual(['bob']);
  });
});

describe('recommendations', () => {
  it('uses real events, works without AI, and asks the AI once', async () => {
    const music = await makeEvent({ title: 'Music night' });
    const taken = await makeEvent();
    await makeEvent({ startDate: new Date(Date.now() - DAY) });
    await makeTicket(taken.id, 'ann');

    pickEvents.mockRejectedValueOnce(new Error('down'));
    expect((await as('ann', () => getRecommendations())).events).toMatchObject([{ id: music.id, reason: 'Matches your interest in music' }]);

    pickEvents.mockResolvedValue({ recommendations: [{ eventId: music.id, relevanceScore: 1, reason: 'You like live shows' }, { eventId: 'made-up', relevanceScore: 1, reason: 'x' }] });
    for (let i = 0; i < 2; i++) expect((await as('ann', () => getRecommendations())).events).toMatchObject([{ id: music.id, reason: 'You like live shows' }]);
    expect(pickEvents).toHaveBeenCalledTimes(2);
  });
});
