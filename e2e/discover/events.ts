import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as s from '../../src/lib/db/schema';
import { sql } from '../seed';

const db = drizzle(sql, { schema: s });
const H = 3_600_000;
const D = 24 * H;

/** Makes an event of its own, so no test changes the sample events. Defaults: public, published, in five days. */
export async function newEvent(over: Record<string, unknown> = {}) {
  const id = randomUUID();
  const title = (over.title as string) ?? `QA event ${id.slice(0, 8)}`;
  const start = new Date(Date.now() + 5 * D);
  await db.insert(s.events).values({
    id,
    slug: `qa-${id}`,
    title,
    category: 'Meetup',
    description: `${title} is a test event.`,
    startDate: start,
    endDate: new Date(start.getTime() + 3 * H),
    location: { venue: 'QA Hall' },
    capacity: 50,
    registeredCount: 0,
    status: 'published',
    organizerId: 'org',
    waitlistEnabled: true,
    imageUrl: null,
    ...over,
  } as any);
  return { id, title, start };
}

/** A ticket for someone, so that a private event opens for them. */
export async function ticketFor(eventId: string, userId: string) {
  const n = randomUUID().slice(0, 8).toUpperCase();
  await db.insert(s.tickets).values({ eventId, userId, ticketNumber: `TKT-${n}`, entryCode: '123456', price: '0', status: 'confirmed', qrCode: `TKT-${n}:qa` });
}
