import { eventId, sql } from '../seed';

export { eventId };

const tag = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const code6 = () => String(Math.floor(100000 + Math.random() * 900000));

export type Live = { id: string; title: string; tickets: Record<string, { ticketNumber: string; entryCode: string }> };

/**
 * An event running right now (started an hour ago, ends in four hours) with a ticket for each person.
 * Tickets in `status` other than 'confirmed' are written as given. `vol` is made a scanner.
 */
export async function runningEvent(people: string[], opts: { status?: Record<string, string>; organizer?: string } = {}): Promise<Live> {
  const t = tag();
  const title = `QA live ${t}`;
  const start = new Date(Date.now() - 3_600_000);
  const end = new Date(Date.now() + 4 * 3_600_000);
  const [ev] = await sql`insert into events (slug, title, description, start_date, end_date, category, status, type, location, capacity, registered_count, organizer_id, waitlist_enabled, visibility, target_audience)
    values (${`qa-${t.toLowerCase()}`}, ${title}, 'Made by the browser tests.', ${start}, ${end}, 'Meetup', 'active', 'physical', ${sql.json({ venue: 'QA hall' })}, 100, ${people.length}, ${opts.organizer ?? 'org'}, false, 'public', 'Both')
    returning id`;
  const tickets: Live['tickets'] = {};
  for (const person of people) {
    const ticketNumber = `TKT-${t}${person.toUpperCase()}`;
    const entryCode = code6();
    tickets[person] = { ticketNumber, entryCode };
    await sql`insert into tickets (event_id, user_id, ticket_number, entry_code, status, price, qr_code)
      values (${ev.id}, ${person}, ${ticketNumber}, ${entryCode}, ${opts.status?.[person] ?? 'confirmed'}, '0', ${`${ticketNumber}:abc`})`;
  }
  await sql`insert into event_staff (event_id, user_id, role, permissions) values (${ev.id}, 'vol', 'volunteer', ${sql.json(['scan_tickets'])})`;
  return { id: ev.id, title, tickets };
}

/** Writes a ticket for a person on an event, for cases the app refuses (cancelled, expired). */
export async function addTicket(eventIdValue: string, person: string, status: string) {
  const ticketNumber = `TKT-X${tag()}`;
  await sql`insert into tickets (event_id, user_id, ticket_number, entry_code, status, price, qr_code)
    values (${eventIdValue}, ${person}, ${ticketNumber}, ${code6()}, ${status}, '0', ${`${ticketNumber}:abc`})`;
  return ticketNumber;
}

export async function ticketStatus(ticketNumber: string) {
  const [row] = await sql`select status, verified_at, verified_by from tickets where ticket_number = ${ticketNumber}`;
  return row as { status: string; verified_at: Date | null; verified_by: string | null } | undefined;
}

export async function countCheckedIn(eventIdValue: string, ticketNumber: string) {
  const [row] = await sql`select count(*)::int as n from tickets where event_id = ${eventIdValue} and ticket_number = ${ticketNumber} and status = 'checked-in'`;
  return row.n as number;
}
