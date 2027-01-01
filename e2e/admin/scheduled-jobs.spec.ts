import { and, eq, inArray } from 'drizzle-orm';
import { expect, test } from '../test';
import { db, s } from './helpers';

// The job changes every event and waitlist in the database, so each test only reads or works on rows it made.
test.describe.configure({ mode: 'serial' });

const SECRET = 'only-for-browser-tests';
const HOUR = 3_600_000;
const stamp = Date.now();
const made: string[] = [];

async function makeEvent(title: string, startMs: number, endMs: number, status = 'published') {
  const [event] = await db
    .insert(s.events)
    .values({
      slug: `job-${stamp}-${made.length}`, title, description: 'Made by a browser test', category: 'Meetup',
      location: { venue: 'Test room' }, capacity: 50, organizerId: 'org', status,
      startDate: new Date(startMs), endDate: new Date(endMs), waitlistEnabled: true,
    })
    .returning();
  made.push(event.id);
  return event;
}

const statusOf = async (id: string) => (await db.select({ status: s.events.status }).from(s.events).where(eq(s.events.id, id)))[0].status;

test.afterAll(async () => {
  if (!made.length) return;
  await db.delete(s.notifications).where(eq(s.notifications.title, `Reminder: Job reminder ${stamp}`));
  await db.delete(s.waitlist).where(inArray(s.waitlist.eventId, made));
  await db.delete(s.tickets).where(inArray(s.tickets.eventId, made));
  await db.delete(s.events).where(inArray(s.events.id, made));
});

test('the scheduled job refuses a caller without the secret', async ({ request }) => {
  expect((await request.get('/api/cron/lifecycle')).status()).toBe(401);
  expect((await request.get('/api/cron/lifecycle', { headers: { Authorization: 'Bearer wrong-secret' } })).status()).toBe(401);
  expect((await request.post('/api/cron/lifecycle', { headers: { 'x-cron-secret': 'wrong-secret' } })).status()).toBe(401);
});

test('the scheduled job starts and finishes events when called with the secret', async ({ request }) => {
  const starting = await makeEvent(`Job start ${stamp}`, Date.now() - HOUR, Date.now() + 2 * HOUR);
  const ending = await makeEvent(`Job end ${stamp}`, Date.now() - 3 * HOUR, Date.now() - HOUR);

  const answer = await request.get('/api/cron/lifecycle', { headers: { Authorization: `Bearer ${SECRET}` } });
  expect(answer.status()).toBe(200);
  expect(await answer.json()).toMatchObject({ success: true });
  expect(await statusOf(starting.id)).toBe('active');
  expect(await statusOf(ending.id)).toBe('completed');
});

test('a reminder goes to each ticket holder once, not twice', async ({ request }) => {
  const title = `Job reminder ${stamp}`;
  const soon = await makeEvent(title, Date.now() + 5 * HOUR, Date.now() + 8 * HOUR);
  await db.insert(s.tickets).values({
    eventId: soon.id, userId: 'ann', ticketNumber: `TKT-JOB-${stamp}`, entryCode: '482913', price: '0', status: 'confirmed', qrCode: `TKT-ann:job${stamp}`,
  });
  const count = async () => (await db.select({ id: s.notifications.id }).from(s.notifications)
    .where(and(eq(s.notifications.userId, 'ann'), eq(s.notifications.title, `Reminder: ${title}`)))).length;

  expect((await request.get('/api/cron/lifecycle', { headers: { Authorization: `Bearer ${SECRET}` } })).status()).toBe(200);
  expect(await count()).toBe(1);
  expect((await request.get('/api/cron/lifecycle', { headers: { Authorization: `Bearer ${SECRET}` } })).status()).toBe(200);
  expect(await count()).toBe(1);
});

test('an expired waitlist offer is freed and the next person in line gets it', async ({ request }) => {
  const event = await makeEvent(`Job waitlist ${stamp}`, Date.now() + 48 * HOUR, Date.now() + 50 * HOUR);
  await db.insert(s.waitlist).values([
    { eventId: event.id, userId: 'ann', position: 1, status: 'reserved', expiresAt: new Date(Date.now() - HOUR) },
    { eventId: event.id, userId: 'ines', position: 2, status: 'waiting' },
  ]);

  expect((await request.get('/api/cron/lifecycle', { headers: { Authorization: `Bearer ${SECRET}` } })).status()).toBe(200);
  const rows = await db.select({ userId: s.waitlist.userId, status: s.waitlist.status }).from(s.waitlist).where(eq(s.waitlist.eventId, event.id));
  expect(rows.find((r) => r.userId === 'ann')?.status).toBe('expired');
  expect(rows.find((r) => r.userId === 'ines')?.status).toBe('reserved');
});
