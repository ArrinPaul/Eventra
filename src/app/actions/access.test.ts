import { beforeAll, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock('@/lib/db', async () => (await import('@/test/db')).createTestDb());
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/better-auth', () => ({ authServer: { api: { getSession: async () => (session.userId ? { user: { id: session.userId } } : null) } } }));
vi.mock('@/lib/ai', () => ({}));
vi.mock('@/lib/gamification/awards', () => ({ awardXP: async () => {}, rewardReferral: async () => {} }));

import * as dbModule from '@/lib/db';
import { activityFeed, eventFeedback, events, eventStaff, posts, tickets, users } from '@/lib/db/schema';
import { createCommunity, getCommunityPosts, getJoinRequests, getPostComments, joinCommunity, respondToJoinRequest } from './communities';
import { deleteEvent, getEventById, getEvents } from './events';
import { getEventDiscussion } from './event-engagement';
import { getActivityFeed } from './feed';
import { getEventFeedbackAnalytics } from './feedback';
import { getUserMeetings, requestMeeting } from './meetings';
import { registerForEvent } from './registrations';
import { globalSearch } from './search';
import { getUserById } from './users';

const { db, client } = dbModule as unknown as Awaited<ReturnType<typeof import('@/test/db').createTestDb>>;
const as = <T>(userId: string | null, run: () => Promise<T>) => {
  session.userId = userId;
  return run();
};
const ids: Record<'open' | 'private' | 'draft', string> = { open: '', private: '', draft: '' };

beforeAll(async () => {
  await db.insert(users).values([
    { id: 'owner', email: 'owner@x.test', name: 'Owner', role: 'organizer' },
    { id: 'mod', email: 'mod@x.test', name: 'Mod' },
    { id: 'guest', email: 'guest@x.test', name: 'Guest', phone: '555-0100', bloodGroup: 'O+' },
    { id: 'stranger', email: 'stranger@x.test', name: 'Stranger' },
  ]);
  const base = { description: 'd', category: 'c', location: {}, capacity: 10, organizerId: 'owner', startDate: new Date(), endDate: new Date(Date.now() + 86_400_000) };
  for (const key of ['open', 'private', 'draft'] as const) {
    const [event] = await db
      .insert(events)
      .values({ ...base, slug: key, title: `${key} event`, status: key === 'draft' ? 'draft' : 'published', visibility: key === 'private' ? 'private' : 'public' })
      .returning();
    ids[key] = event.id;
    await db.insert(tickets).values({ eventId: event.id, userId: 'guest', ticketNumber: `TKT-${key}`, price: '0', status: 'checked-in' });
    await db.insert(eventStaff).values({ eventId: event.id, userId: 'mod', role: 'moderator' });
  }
}, 60_000);

describe('database', () => {
  it('gives the public API role no access to any table', async () => {
    await client.exec('set role anon');
    await expect(client.query('select * from users')).rejects.toThrow('permission denied');
    await client.exec('reset role');
    const { rows } = await client.query(
      `select tablename from pg_tables where schemaname = 'public' and (not rowsecurity or has_table_privilege('anon', 'public.' || quote_ident(tablename), 'select, insert, update, delete'))`
    );
    expect(rows).toEqual([]);
  });
});

describe('event visibility', () => {
  it('shows a private event only to its team and ticket holders', async () => {
    expect(await as(null, () => getEventById(ids.private))).toBeNull();
    expect(await as('stranger', () => getEventById(ids.private))).toBeNull();
    expect(await as('guest', () => getEventById(ids.private))).toMatchObject({ id: ids.private });
    expect(await as('owner', () => getEventById(ids.private))).toMatchObject({ id: ids.private });
  });

  it('shows a draft only to its team', async () => {
    expect(await as('guest', () => getEventById(ids.draft))).toBeNull();
    expect(await as('mod', () => getEventById(ids.draft))).toMatchObject({ id: ids.draft });
  });

  it('keeps private events and drafts out of lists and search', async () => {
    expect((await as('stranger', () => getEvents())).map((e) => e.id)).toEqual([ids.open]);
    expect((await as('stranger', () => globalSearch('event'))).events.map((e) => e.id)).toEqual([ids.open]);
    // `%` and `_` are text to look for, not wildcards.
    expect(await as('stranger', () => getEvents({ search: '_' }))).toEqual([]);
    expect((await as('stranger', () => globalSearch('%%'))).events).toEqual([]);
    // Finding someone by email would show that the address has an account.
    expect((await as('stranger', () => globalSearch('@x.test'))).users).toEqual([]);
  });

  it('does not let a stranger register for or read a private event', async () => {
    expect(await as('stranger', () => registerForEvent(ids.private))).toMatchObject({ success: false, error: 'Event not found' });
    await db.insert(activityFeed).values({ userId: 'guest', type: 'event_discussion', targetId: ids.private, content: 'secret' });
    expect(await as('stranger', () => getEventDiscussion(ids.private))).toEqual([]);
    expect(await as('guest', () => getEventDiscussion(ids.private))).toHaveLength(1);
  });

  it('does not let a moderator delete the event', async () => {
    await expect(as('mod', () => deleteEvent(ids.open))).rejects.toThrow('Only the event organizer');
  });
});

describe('personal data', () => {
  it('leaves contact and health details out of public profiles', async () => {
    const profile = await as('stranger', () => getUserById('guest'));
    expect(profile).toMatchObject({ name: 'Guest' });
    for (const key of ['email', 'phone', 'mobile', 'bloodGroup', 'gender']) expect(profile).not.toHaveProperty(key);
  });

  it('does not reveal contact details to someone who asks for a meeting', async () => {
    const startTime = new Date(Date.now() + 3_600_000).toISOString();
    expect(await as('stranger', () => requestMeeting({ eventId: ids.open, recipientId: 'guest', title: 'Hi', startTime }))).toMatchObject({ success: true });
    const { meetings } = await as('stranger', () => getUserMeetings());
    expect(meetings).toHaveLength(1);
    expect(JSON.stringify(meetings)).not.toMatch(/555-0100|O\+|guest@x\.test/);
  });

  it('returns only the caller’s own public activity', async () => {
    await db.insert(activityFeed).values([
      { userId: 'owner', type: 'organizer_webhook', content: 'https://hook', metadata: { secret: 's3cret' } },
      { userId: 'owner', type: 'event_created', content: 'mine' },
    ]);
    expect((await as('owner', () => getActivityFeed())).map((r) => r.activity.type)).toEqual(['event_created']);
    expect(await as('stranger', () => getActivityFeed())).toEqual([]);
  });

  it('never tells organizers who wrote feedback', async () => {
    await db.insert(eventFeedback).values({ eventId: ids.open, userId: 'guest', rating: 2, comment: 'meh' });
    const { feedbackList } = await as('owner', () => getEventFeedbackAnalytics(ids.open));
    expect(feedbackList).toHaveLength(1);
    expect(JSON.stringify(feedbackList)).not.toContain('guest');
  });
});

describe('private communities', () => {
  it('needs approval before posts and comments can be read', async () => {
    const created: any = await as('owner', () => createCommunity({ name: 'Club', description: 'A private club', category: 'c', isPrivate: true }));
    const id = created.community.id;
    const [post] = await db.insert(posts).values({ communityId: id, authorId: 'owner', content: 'secret' }).returning();

    expect(await as('guest', () => joinCommunity(id))).toMatchObject({ success: true, pending: true });
    expect(await as('guest', () => getCommunityPosts(id))).toEqual([]);
    expect(await as('guest', () => getPostComments(post.id))).toEqual([]);

    expect(await as('guest', () => respondToJoinRequest(id, 'guest', true))).toMatchObject({ success: false });
    expect(await as('owner', () => getJoinRequests(id))).toMatchObject([{ id: 'guest' }]);
    expect(await as('owner', () => respondToJoinRequest(id, 'guest', true))).toMatchObject({ success: true });
    expect(await as('guest', () => getCommunityPosts(id))).toHaveLength(1);
  });
});
