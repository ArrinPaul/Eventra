import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { and, eq } from 'drizzle-orm';

const session = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock('@/lib/db', async () => (await import('@/test/db')).createTestDb());
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/better-auth', () => ({ authServer: { api: { getSession: async () => (session.userId ? { user: { id: session.userId } } : null) } } }));
vi.mock('@/lib/ai', () => ({ generateEmbedding: async () => [] }));
vi.mock('@/lib/gamification/awards', () => ({ awardXP: async () => {}, rewardReferral: async () => {} }));
vi.mock('@/lib/activity-log', () => ({ logActivity: async () => {} }));
vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: async () => {} }));
vi.mock('@/core/services/email', () => ({ sendEmail: async () => {}, constructConfirmationEmail: () => ({ subject: '', html: '' }) }));

import * as dbModule from '@/lib/db';
import { events, tickets, users, waitlist } from '@/lib/db/schema';
import { moderateEventStatus, updateAdminUserRole } from './admin';
import { createEvent, getEventById, getEvents, updateEvent } from './events';
import { getEventTasks, saveEventTasks } from './kanban-tasks';
import { cancelRegistration, getRegistrationStatus, registerForEvent } from './registrations';
import { updateUserDetails } from './users';
import { getMyWaitlistStatus, leaveWaitlist } from './waitlist';
import { createDiscussionMessage, getEventDiscussion, likeDiscussionMessage } from './event-engagement';

const { db } = dbModule as unknown as Awaited<ReturnType<typeof import('@/test/db').createTestDb>>;
const as = <T>(userId: string | null, run: () => Promise<T>) => {
  session.userId = userId;
  return run();
};
const DAY = 86_400_000;
const form = { title: 'My event', description: 'A nice long description', category: 'Workshop', location: { venue: 'Hall' }, capacity: 10 };

let n = 0;
const makeEvent = async (values: Partial<typeof events.$inferInsert> = {}) => {
  const [event] = await db
    .insert(events)
    .values({ ...form, slug: `e${n++}`, organizerId: 'org', status: 'published', startDate: new Date(Date.now() + DAY), endDate: new Date(Date.now() + 2 * DAY), ...values })
    .returning();
  return event;
};
const statusOf = async (id: string) => (await db.query.events.findFirst({ where: eq(events.id, id) }))!.status;
const roleOf = async (id: string) => (await db.query.users.findFirst({ where: eq(users.id, id) }))!.role;

beforeAll(async () => {
  await db.insert(users).values(
    [['admin', 'admin'], ['org', 'organizer'], ['ann', 'student'], ['bob', 'attendee'], ['cat', 'attendee'], ['new', 'attendee']].map(([id, role]) => ({
      id, role, name: id, email: `${id}@x.test`,
    }))
  );
}, 60_000);

beforeEach(async () => {
  await db.delete(tickets);
  await db.delete(events);
  await db.update(users).set({ role: 'organizer' }).where(eq(users.id, 'org'));
});

describe('events', () => {
  it('creates a draft that only its organizer can see, then publishes it', async () => {
    const created = await as('org', () => createEvent({ ...form, status: 'draft', startDate: Date.now() + DAY, endDate: Date.now() + 2 * DAY }));
    expect(created).toMatchObject({ success: true, data: { status: 'draft' } });
    const id = created.data.id;

    expect((await as('org', () => getEvents({ organizerId: 'org' }))).map((e) => e.id)).toEqual([id]);
    expect(await as('bob', () => getEvents({ organizerId: 'org' }))).toEqual([]);

    expect(await as('org', () => updateEvent(id, { status: 'published' }))).toMatchObject({ success: true });
    expect((await as('bob', () => getEvents())).map((e) => e.id)).toEqual([id]);
  });

  it('refuses an end before the start, on create and on edit', async () => {
    const bad = await as('org', () => createEvent({ ...form, startDate: Date.now() + 2 * DAY, endDate: Date.now() + DAY }));
    expect(bad).toMatchObject({ success: false, error: 'The event must end after it starts.' });
    const event = await makeEvent();
    expect(await as('org', () => updateEvent(event.id, { endDate: Date.now() }))).toMatchObject({ success: false });
  });

  it('keeps started events in the public list', async () => {
    const event = await makeEvent({ status: 'active' });
    expect((await as(null, () => getEvents())).map((e) => e.id)).toEqual([event.id]);
  });

  it('does not let an organizer republish an event an admin took down', async () => {
    const event = await makeEvent();
    await as('admin', () => moderateEventStatus(event.id, 'suspend'));
    expect(await as('org', () => updateEvent(event.id, { status: 'published' }))).toMatchObject({ success: false });
    expect(await as('bob', () => getEventById(event.id))).toBeNull();
    expect(await as('org', () => getEventById(event.id))).toMatchObject({ id: event.id });
  });
});

describe('organizer role', () => {
  const finish = (role: string) => as('new', () => updateUserDetails('new', { name: 'New', role, onboardingCompleted: true }));

  it('is given at signup, removed by an admin, and cannot be taken back', async () => {
    expect(await finish('admin')).toMatchObject({ success: true, user: { role: 'attendee' } });
    await db.update(users).set({ onboardingCompleted: false }).where(eq(users.id, 'new'));

    expect(await finish('organizer')).toMatchObject({ success: true, user: { role: 'organizer' } });

    const event = await makeEvent({ organizerId: 'new' });
    await as('bob', () => registerForEvent(event.id));
    expect(await as('admin', () => updateAdminUserRole('new', 'attendee'))).toMatchObject({ success: true });
    expect(await statusOf(event.id)).toBe('draft');
    expect(await as('bob', () => getRegistrationStatus(event.id))).toMatchObject({ status: 'confirmed' });

    expect(await as('new', () => updateEvent(event.id, { status: 'published' }))).toMatchObject({ success: false });
    await as('new', () => updateUserDetails('new', { onboardingCompleted: false }));
    await finish('organizer');
    expect(await roleOf('new')).toBe('attendee');
  });

  it('refuses unknown roles and an admin removing themselves', async () => {
    expect(await as('admin', () => updateAdminUserRole('org', 'king'))).toMatchObject({ success: false });
    expect(await as('admin', () => updateAdminUserRole('admin', 'attendee'))).toMatchObject({ success: false });
    expect(await roleOf('admin')).toBe('admin');
  });
});

describe('registration', () => {
  it.each([
    ['cancelled', { status: 'cancelled' }],
    ['finished', { startDate: new Date(Date.now() - 2 * DAY), endDate: new Date(Date.now() - DAY) }],
  ])('is closed for a %s event', async (_name, values) => {
    const event = await makeEvent(values);
    expect(await as('bob', () => registerForEvent(event.id))).toMatchObject({ success: false, error: 'Registration is closed' });
  });

  it('lets a student cancel and register again, with one ticket and a new code', async () => {
    const event = await makeEvent();
    const first = await as('ann', () => registerForEvent(event.id));
    const ticket = await as('ann', () => getRegistrationStatus(event.id));
    expect(await as('ann', () => cancelRegistration(ticket!.id))).toMatchObject({ success: true });
    expect(await as('ann', () => getRegistrationStatus(event.id))).toBeNull();

    const second = await as('ann', () => registerForEvent(event.id));
    expect(second).toMatchObject({ success: true });
    expect(second).not.toMatchObject({ ticketNumber: (first as any).ticketNumber });
    expect(await db.select().from(tickets).where(eq(tickets.eventId, event.id))).toHaveLength(1);
    expect(await db.query.events.findFirst({ where: eq(events.id, event.id) })).toMatchObject({ registeredCount: 1 });
  });

  it('keeps a freed seat for the waitlist, and lets people queue again', async () => {
    const event = await makeEvent({ capacity: 1, waitlistEnabled: true });
    await as('ann', () => registerForEvent(event.id));
    await as('bob', () => registerForEvent(event.id));
    const ticket = await as('ann', () => getRegistrationStatus(event.id));
    await as('ann', () => cancelRegistration(ticket!.id));

    expect(await as('cat', () => registerForEvent(event.id))).toMatchObject({ success: true, message: 'Added to waitlist' });
    const bob = and(eq(waitlist.eventId, event.id), eq(waitlist.userId, 'bob'));
    expect(await db.query.waitlist.findFirst({ where: bob })).toMatchObject({ status: 'reserved' });

    await db.update(waitlist).set({ status: 'expired' }).where(bob);
    expect(await as('bob', () => registerForEvent(event.id))).toMatchObject({ success: true, message: 'Added to waitlist' });
  });

  it('passes a held seat on when someone leaves the waitlist', async () => {
    const event = await makeEvent({ capacity: 1, waitlistEnabled: true });
    for (const who of ['ann', 'bob', 'cat']) await as(who, () => registerForEvent(event.id));
    await as('ann', async () => cancelRegistration((await getRegistrationStatus(event.id))!.id));
    expect(await as('bob', () => getMyWaitlistStatus(event.id))).toBe('reserved');
    await as('bob', () => leaveWaitlist(event.id));
    expect(await as('bob', () => getMyWaitlistStatus(event.id))).toBeNull();
    expect(await as('cat', () => getMyWaitlistStatus(event.id))).toBe('reserved');
  });

  it('offers new seats to the waitlist when the organizer adds capacity', async () => {
    const event = await makeEvent({ capacity: 1, waitlistEnabled: true });
    await as('ann', () => registerForEvent(event.id));
    await as('bob', () => registerForEvent(event.id));
    await as('org', () => updateEvent(event.id, { capacity: 5 }));
    expect(await db.query.waitlist.findFirst({ where: eq(waitlist.userId, 'bob') })).toMatchObject({ status: 'reserved' });
  });

  it('refuses a capacity below the number already registered', async () => {
    const event = await makeEvent({ capacity: 5 });
    for (const who of ['ann', 'bob']) await as(who, () => registerForEvent(event.id));
    expect(await as('org', () => updateEvent(event.id, { capacity: 1 }))).toMatchObject({ success: false });
  });
});

describe('questions', () => {
  it('counts one helpful vote per person', async () => {
    const event = await makeEvent();
    const { id } = await as('ann', () => createDiscussionMessage({ eventId: event.id, content: 'Recording?', isQuestion: true }));
    for (const who of ['bob', 'bob', 'cat']) await as(who, () => likeDiscussionMessage(id!));
    expect(await as('bob', () => getEventDiscussion(event.id))).toMatchObject([{ likes: 2, likedByMe: true }]);
    expect(await as('ann', () => getEventDiscussion(event.id))).toMatchObject([{ likes: 2, likedByMe: false }]);
  });
});

describe('task board', () => {
  const task = { id: 'task-1', content: 'Book hall', column: 'planning', priority: 'medium', estimatedDuration: '1 day' };

  it('keeps ids when a card moves, and keeps the old board when saving fails', async () => {
    const event = await makeEvent();
    await as('org', () => saveEventTasks(event.id, [task]));
    const [saved] = await as('org', () => getEventTasks(event.id));
    await as('org', () => saveEventTasks(event.id, [{ ...saved, column: 'done' }]));
    expect(await as('org', () => getEventTasks(event.id))).toMatchObject([{ taskId: 'task-1', column: 'done' }]);

    expect(await as('org', () => saveEventTasks(event.id, [task, { id: 'broken' }]))).toMatchObject({ success: false });
    expect(await as('org', () => getEventTasks(event.id))).toHaveLength(1);
  });
});
