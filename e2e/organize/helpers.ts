import { sql } from '../seed';

const H = 3_600_000;

/** An event of the test's own (run by `org`), so the seeded events stay as they are. */
export async function makeEvent(title: string, { status = 'published', registered = 0, days = 30, capacity = 20 } = {}) {
  const id = crypto.randomUUID();
  const start = new Date(Date.now() + days * 24 * H);
  await sql`insert into events (id, slug, title, category, description, start_date, end_date, location, capacity, registered_count, status, organizer_id, waitlist_enabled, image_url, type, visibility, target_audience)
    values (${id}, ${`qa-${id}`}, ${title}, 'Workshop', 'Made by the organize tests, to check every tool of the organizer.', ${start}, ${new Date(start.getTime() + 3 * H)}, ${sql.json({ venue: 'Test Hall' })}, ${capacity}, ${registered}, ${status}, 'org', true, null, 'physical', 'public', 'Both')`;
  return { id, path: `/events/${id}` };
}

/** A confirmed ticket for someone, so they count as a guest of the event. */
export async function addTicket(eventId: string, userId: string) {
  await sql`insert into tickets (event_id, user_id, ticket_number, entry_code, price, status, qr_code)
    values (${eventId}, ${userId}, ${`TKT-${eventId.slice(0, 8)}-${userId}`.toUpperCase()}, '482913', '0', 'confirmed', ${`TKT-${userId}:qa`})`;
}
