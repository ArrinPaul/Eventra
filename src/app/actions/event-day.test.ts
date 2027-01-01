import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';

const session = vi.hoisted(() => ({ userId: null as string | null }));
const sendBulkEmail = vi.hoisted(() => vi.fn(async (list: { to: string }[]) => ({ sent: list.length, failed: 0 })));
const ai = vi.hoisted(() => ({ certificate: vi.fn() }));

vi.mock('@/lib/db', async () => (await import('@/test/db')).createTestDb());
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/better-auth', () => ({ authServer: { api: { getSession: async () => (session.userId ? { user: { id: session.userId } } : null) } } }));
vi.mock('@/lib/ai', () => ({ certificatePersonalizedMessageFlow: ai.certificate }));
vi.mock('@/core/services/email', () => ({
  sendBulkEmail,
  sendEmail: async () => ({ success: true }),
  constructAnnouncementEmail: () => ({ subject: 'a', html: '' }),
  constructFeedbackEmail: (_n: string, _t: string, url: string) => ({ subject: 'f', html: url }),
  constructCertificateEmail: () => ({ subject: 'c', html: '' }),
  constructConfirmationEmail: () => ({ subject: 'r', html: '' }),
}));

import * as dbModule from '@/lib/db';
import { events, networkingMeetings, notifications, pushSubscriptions, stageMessages, tickets, users } from '@/lib/db/schema';
import { closeContentReport, listContentReports, reportContent } from './content-reports';
import { anonymizeUser } from '@/lib/anonymize-user';
import { runEventLifecycleSync } from '@/lib/event-lifecycle';
import { awardXP } from '@/lib/gamification/awards';
import { generateQrPayload } from '@/core/utils/crypto';
import { checkInTicket, getScannerEvents } from './check-in';
import { bulkIssueCertificates } from './certificates';
import { addEventStaff } from './collab';
import { createPost, likePost } from './communities';
import { createEventUpdate } from './event-updates';
import { deleteEvent, updateEvent } from './events';
import { enterReferralCode, getReferral } from './referrals';
import { requestMeeting, respondToMeeting, cancelMeeting } from './meetings';
import { getNetworkingSnapshot, respondToConnectionRequest, sendConnectionRequest } from './networking';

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
    .values({ slug: `e${n++}`, title: 'Event', description: 'd', category: 'c', location: {}, capacity: 10, organizerId: 'org', status: 'published', startDate: new Date(Date.now() - HOUR), endDate: new Date(Date.now() + HOUR), ...values })
    .returning();
  return event;
};
const makeTicket = async (eventId: string, userId: string, status = 'confirmed') => {
  const ticketNumber = `TKT-${userId.toUpperCase()}${n++}`;
  const [ticket] = await db
    .insert(tickets)
    .values({ eventId, userId, ticketNumber, price: '0', status, qrCode: generateQrPayload(ticketNumber) })
    .returning();
  return ticket;
};
const ticketStatus = async (id: string) => (await db.query.tickets.findFirst({ where: eq(tickets.id, id) }))!.status;
const eventStatus = async (id: string) => (await db.query.events.findFirst({ where: eq(events.id, id) }))?.status;

beforeAll(async () => {
  await db.insert(users).values(
    [['org', 'organizer'], ['vol', 'attendee'], ['ann', 'attendee'], ['bob', 'student'], ['cat', 'attendee']].map(([id, role]) => ({
      id, role, name: id, email: `${id}@x.test`, phone: '555',
    }))
  );
}, 60_000);

beforeEach(async () => {
  sendBulkEmail.mockClear();
  await db.delete(networkingMeetings);
  await db.delete(tickets);
  await db.delete(events);
});

describe('check-in', () => {
  it('lets a new volunteer scan their event', async () => {
    const event = await makeEvent();
    const ticket = await makeTicket(event.id, 'ann');
    await as('org', () => addEventStaff(event.id, 'vol@x.test', 'volunteer'));

    expect(await as('vol', () => getScannerEvents())).toMatchObject([{ id: event.id, checkInCount: 0 }]);
    expect(await as('vol', () => checkInTicket(ticket.qrCode!, event.id))).toMatchObject({ success: true });
    expect(await as('vol', () => getScannerEvents())).toMatchObject([{ checkInCount: 1 }]);
    expect(await as('vol', () => checkInTicket(ticket.qrCode!, event.id))).toMatchObject({ success: false, retry: false });
  });

  it('pays an invite once, at the first check-in', async () => {
    await db.insert(users).values([['user_friend01', 'f'], ['user_newbie01', 'n']].map(([id, name]) => ({ id, name, email: `${id}@x.test` })));
    const { code } = await as('user_friend01', () => getReferral());
    expect(await as('user_friend01', () => enterReferralCode(code))).toMatchObject({ success: false });
    expect(await as('user_newbie01', () => enterReferralCode(code))).toEqual({ success: true });
    expect(await as('user_newbie01', () => enterReferralCode(code))).toMatchObject({ success: false });

    for (const event of [await makeEvent(), await makeEvent()]) {
      const ticket = await makeTicket(event.id, 'user_newbie01');
      await as('org', () => checkInTicket(ticket.qrCode!, event.id));
    }
    const xp = async (id: string) => (await db.query.users.findFirst({ where: eq(users.id, id) }))!.xp;
    expect(await xp('user_friend01')).toBe(250);
    expect(await xp('user_newbie01')).toBe(50 + 250 + 50);
    expect(await as('user_newbie01', () => getReferral())).toMatchObject({ canEnterCode: false });
  });

  it('shows co-organizers their event, and strangers nothing', async () => {
    const event = await makeEvent({ coOrganizerIds: ['cat'] });
    expect(await as('cat', () => updateEvent(event.id, { coOrganizerIds: ['cat', 'bob'] }))).toMatchObject({ success: false });
    expect(await as('cat', () => updateEvent(event.id, { title: 'New title' }))).toMatchObject({ success: true });
    expect(await as('cat', () => getScannerEvents())).toMatchObject([{ id: event.id }]);
    expect(await as('bob', () => getScannerEvents())).toEqual([]);
  });

  it('refuses a scanned code without a valid signature, but accepts a typed number', async () => {
    const event = await makeEvent();
    const ticket = await makeTicket(event.id, 'ann');
    expect(await as('org', () => checkInTicket(ticket.ticketNumber, event.id))).toMatchObject({ success: false });
    expect(await as('org', () => checkInTicket(ticket.ticketNumber, event.id, { typed: true }))).toMatchObject({ success: true });
  });

  it('accepts an offline scan that arrives after the event ended', async () => {
    const event = await makeEvent({ startDate: new Date(Date.now() - 5 * HOUR), endDate: new Date(Date.now() - HOUR) });
    const ticket = await makeTicket(event.id, 'ann', 'expired');
    expect(await as('org', () => checkInTicket(ticket.qrCode!, event.id))).toMatchObject({ success: false });
    const scannedAt = new Date(Date.now() - 2 * HOUR).toISOString();
    expect(await as('org', () => checkInTicket(ticket.qrCode!, event.id, { scannedAt }))).toMatchObject({ success: true });
  });
});

describe('scheduled job', () => {
  it('starts and finishes events, asks for feedback, and cleans up', async () => {
    const running = await makeEvent();
    const ended = await makeEvent({ endDate: new Date(Date.now() - HOUR / 2) });
    await makeTicket(ended.id, 'ann', 'checked-in');
    await db.insert(stageMessages).values({ eventId: running.id, senderId: 'ann', isHost: false, type: 'stage_ended', payload: { type: 'stage_ended' }, createdAt: new Date(Date.now() - 48 * HOUR) });

    await runEventLifecycleSync();
    expect(await eventStatus(running.id)).toBe('active');
    expect(await eventStatus(ended.id)).toBe('completed');
    expect(sendBulkEmail.mock.calls[0][0]).toMatchObject([{ to: 'ann@x.test', html: expect.stringContaining(`/events/${ended.id}/feedback`) }]);
    expect(await db.select().from(stageMessages)).toEqual([]);

    sendBulkEmail.mockClear();
    await runEventLifecycleSync();
    expect(sendBulkEmail).not.toHaveBeenCalled();
  });
});

describe('messages and certificates', () => {
  it('emails everyone with a ticket, once', async () => {
    const event = await makeEvent();
    await makeTicket(event.id, 'ann');
    await makeTicket(event.id, 'bob', 'checked-in');
    await makeTicket(event.id, 'cat', 'cancelled');
    await as('org', () => createEventUpdate({ eventId: event.id, title: 't', content: 'c', sendEmail: true }));
    expect(sendBulkEmail.mock.calls[0][0].map((m) => m.to).sort()).toEqual(['ann@x.test', 'bob@x.test']);
  });

  it('issues certificates when the AI is down', async () => {
    ai.certificate.mockRejectedValue(new Error('down'));
    const event = await makeEvent();
    const ticket = await makeTicket(event.id, 'ann', 'checked-in');
    expect(await as('org', () => bulkIssueCertificates(event.id))).toMatchObject({ success: true, count: 1, remaining: 0 });
    expect((await db.query.tickets.findFirst({ where: eq(tickets.id, ticket.id) }))!.personalizedMessage).toContain('Event');
  });
});

describe('deleting', () => {
  it('cancels an event that has tickets, and deletes one that has none', async () => {
    const event = await makeEvent();
    const ticket = await makeTicket(event.id, 'ann');
    expect(await as('org', () => deleteEvent(event.id))).toMatchObject({ success: true, cancelled: true });
    expect(await eventStatus(event.id)).toBe('cancelled');
    expect(await ticketStatus(ticket.id)).toBe('cancelled');
    expect(sendBulkEmail).toHaveBeenCalledOnce();

    const empty = await makeEvent();
    expect(await as('org', () => deleteEvent(empty.id))).toMatchObject({ success: true, cancelled: false });
    expect(await eventStatus(empty.id)).toBeUndefined();
  });

  it('removes personal data of a deleted account and unpublishes their events', async () => {
    await db.insert(users).values({ id: 'gone', email: 'gone@x.test', name: 'Gone', phone: '1', role: 'organizer' });
    const event = await makeEvent({ organizerId: 'gone' });
    await db.insert(notifications).values({ userId: 'gone', title: 't', message: 'm', type: 'info' });
    await db.insert(pushSubscriptions).values({ userId: 'gone', endpoint: 'https://push.test/gone', p256dh: 'a', auth: 'b' });
    await anonymizeUser('gone');
    expect(await db.query.users.findFirst({ where: eq(users.id, 'gone') })).toMatchObject({ name: 'Deleted user', phone: null, role: 'attendee' });
    expect((await db.query.users.findFirst({ where: eq(users.id, 'gone') }))!.email).not.toContain('x.test');
    expect(await eventStatus(event.id)).toBe('draft');
    expect(await db.select().from(notifications).where(eq(notifications.userId, 'gone'))).toEqual([]);
    expect(await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, 'gone'))).toEqual([]);
  });
});

describe('people', () => {
  it('keeps a connection request pending until it is accepted', async () => {
    await as('ann', () => sendConnectionRequest('bob'));
    expect(await as('ann', () => getNetworkingSnapshot())).toMatchObject({ acceptedConnections: [], pendingSent: [{ otherUser: { id: 'bob' } }] });
    expect(await as('bob', () => getNetworkingSnapshot())).toMatchObject({ acceptedConnections: [], pendingReceived: [{ otherUser: { id: 'ann' } }] });
    await as('bob', () => respondToConnectionRequest('ann', true));
    expect(await as('ann', () => getNetworkingSnapshot())).toMatchObject({ acceptedConnections: [{ otherUser: { id: 'bob' } }], pendingSent: [] });
  });

  it('checks both calendars for a meeting, and does not revive a cancelled one', async () => {
    const event = await makeEvent();
    for (const id of ['ann', 'bob', 'cat']) await makeTicket(event.id, id);
    const startTime = new Date(Date.now() + 24 * HOUR).toISOString();
    const first: any = await as('ann', () => requestMeeting({ eventId: event.id, recipientId: 'bob', title: 'Hi', startTime }));
    expect(first).toMatchObject({ success: true });
    expect(await as('bob', () => requestMeeting({ eventId: event.id, recipientId: 'cat', title: 'Hi', startTime }))).toMatchObject({ success: false });
    await as('ann', () => cancelMeeting(first.meeting.id));
    expect(await as('bob', () => respondToMeeting(first.meeting.id, 'accept'))).toMatchObject({ success: false });
  });

  it('counts one like per person and takes it back on the second click', async () => {
    const created: any = await as('ann', () => createPost({ content: 'hello' }));
    expect(await as('bob', () => likePost(created.post.id))).toMatchObject({ success: true, liked: true, likes: 1 });
    expect(await as('cat', () => likePost(created.post.id))).toMatchObject({ liked: true, likes: 2 });
    expect(await as('bob', () => likePost(created.post.id))).toMatchObject({ liked: false, likes: 1 });
  });

  it('does not lose points when two awards happen at once', async () => {
    const before = (await db.query.users.findFirst({ where: eq(users.id, 'cat') }))!.xp;
    await Promise.all([awardXP('cat', 10, 'a'), awardXP('cat', 10, 'b')]);
    expect((await db.query.users.findFirst({ where: eq(users.id, 'cat') }))!.xp).toBe(before + 20);
  });

  it('keeps one open report per person and thing, and only admins see it', async () => {
    const event = await makeEvent();
    for (let i = 0; i < 2; i++) expect(await as('ann', () => reportContent('event', event.id, 'This is a scam'))).toMatchObject({ success: true });
    expect(await as('ann', () => reportContent('post', event.id, 'Not a post'))).toMatchObject({ success: false });
    await expect(as('ann', () => listContentReports())).rejects.toThrow('Unauthorized');

    await db.insert(users).values({ id: 'boss', email: 'boss@x.test', name: 'Boss', role: 'admin' }).onConflictDoNothing();
    const [report, ...more] = await as('boss', () => listContentReports());
    expect(more).toEqual([]);
    expect(report).toMatchObject({ kind: 'event', targetId: event.id, label: event.title, text: 'This is a scam' });
    await as('boss', () => closeContentReport(report.id));
    expect(await as('boss', () => listContentReports())).toEqual([]);
  });
});
