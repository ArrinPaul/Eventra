import { randomUUID } from 'crypto';
import type { Page } from '@playwright/test';
import { sql } from '../seed';

const H = 3_600_000, D = 24 * H;

/** An event of the test's own, so that no test changes a sample event. Dates are relative to now. */
export async function makeEvent(opts: { title: string; capacity: number; registered?: number; waitlist?: boolean; status?: string; daysFromNow?: number }) {
  const id = randomUUID();
  const start = new Date(Date.now() + (opts.daysFromNow ?? 5) * D);
  const end = new Date(start.getTime() + 3 * H);
  await sql`insert into events (id, slug, title, description, start_date, end_date, category, status, location, capacity, registered_count, organizer_id, waitlist_enabled)
    values (${id}, ${`e2e-${id}`}, ${opts.title}, 'Made by the browser tests.', ${start}, ${end}, 'Workshop', ${opts.status ?? 'published'},
    ${sql.json({ venue: 'Test Hall' })}, ${opts.capacity}, ${opts.registered ?? 0}, 'org', ${opts.waitlist ?? false})`;
  return { id, title: opts.title };
}

/** A ticket row for a person, as if they had registered (or checked in, with a message, which makes a certificate). */
export async function giveTicket(eventId: string, userId: string, status = 'confirmed', personalizedMessage: string | null = null) {
  const ticketNumber = `TKT-${randomUUID().slice(0, 8).toUpperCase()}`;
  await sql`insert into tickets (event_id, user_id, ticket_number, entry_code, status, price, qr_code, personalized_message)
    values (${eventId}, ${userId}, ${ticketNumber}, '654321', ${status}, '0', ${`TKT-${userId}:${ticketNumber}`}, ${personalizedMessage})`;
  return ticketNumber;
}

/** Seats taken in the database, to prove a click changed the real count and not only the screen. */
export async function registeredCount(eventId: string): Promise<number> {
  const [row] = await sql<{ registered_count: number }[]>`select registered_count from events where id = ${eventId}`;
  return row.registered_count;
}

/** The card of one event on /tickets and /my-events, where people have several. */
export const card = (page: Page, title: string) => page.getByRole('article').filter({ has: page.getByRole('heading', { name: title }) });
