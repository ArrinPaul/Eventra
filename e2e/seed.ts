import { hashPassword } from 'better-auth/crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { TERMS_VERSION } from '../src/lib/legal';
import * as s from '../src/lib/db/schema';
import { emailOf, PASSWORD, PEOPLE, type Person } from './people';

const H = 3_600_000, D = 24 * H;
const url = process.env.DATABASE_URL ?? '';
// This fills the database with made-up people, so it only ever runs against one on this computer.
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error('Browser tests need DATABASE_URL to point at a database on localhost.');

/** For tests that must look at, or prepare, a row directly. */
export const sql = postgres(url, { max: 2, onnotice: () => {} });
/** Event ids are fixed: eventId(0) is the jazz evening, and so on in the order of the list below. */
export const eventId = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

export async function seed() {
  const db = drizzle(sql, { schema: s });
  if ((await db.select({ id: s.users.id }).from(s.users).limit(1)).length) return;
  const password = await hashPassword(PASSWORD);
  const people = Object.entries(PEOPLE) as [Person, (typeof PEOPLE)[Person]][];
  await db.insert(s.users).values(people.map(([id, p], i) => ({ id, name: p.name, role: p.role, email: emailOf(id), emailVerified: true, country: ['India', 'Portugal', 'Kenya'][i % 3], interests: 'Design, Music, Rust', bio: 'Works on small community events.', onboardingCompleted: true, termsVersion: TERMS_VERSION, termsAcceptedAt: new Date(), points: 640 - i * 60, xp: 640 - i * 60, level: 3 })));
  await db.insert(s.authAccounts).values(people.map(([id]) => ({ id: `password-${id}`, userId: id, providerId: 'credential', accountId: id, password })));
  const now = Date.now();
  const at = (days: number, hour: number) => { const d = new Date(now + days * D); d.setHours(hour, 0, 0, 0); return d; };
  const E = [
    ['Riverside Jazz Evening', 'Social', 3, 19, 'Quay House, Lisbon', 120, 84, 'published'],
    ['Rust for Backend Teams', 'Workshop', 6, 10, 'Room 204, Engineering Block', 40, 40, 'published'],
    ['Student Design Showcase', 'Design', 9, 14, 'North Gallery', 200, 61, 'published'],
    ['Campus Hackathon 2027', 'Hackathon', 24, 9, 'Main Auditorium', 300, 187, 'published'],
    ['Founders Breakfast', 'Networking', 12, 8, 'Cafe Aurora', 30, 12, 'published'],
    ['Open Source Meetup', 'Meetup', 0, new Date().getHours(), 'Library, Level 3', 80, 46, 'active'],
    ['Climate Data Panel', 'Panel', -14, 17, 'Lecture Hall B', 150, 97, 'completed'],
    ['Alumni Career Fair', 'Career', 40, 11, 'Sports Hall', 500, 0, 'draft'],
  ] as [string, string, number, number, string, number, number, string][];
  const ev = await db.insert(s.events).values(E.map(([title, category, d, h, venue, capacity, registeredCount, status], i) => ({ id: `00000000-0000-4000-8000-00000000000${i}`, slug: `demo-${i}`, title, category, description: `${title} brings people together for a few focused hours.\n\nDoors open thirty minutes early. Bring your ticket on your phone or printed. Tea and water are free.`, startDate: at(d, h), endDate: new Date(at(d, h).getTime() + 3 * H), location: { venue }, capacity, registeredCount, status, organizerId: 'org', waitlistEnabled: true, imageUrl: null }))).returning();
  const T = (e: any, u: string, status = 'confirmed') => ({ eventId: e.id, userId: u, ticketNumber: `TKT-${(u + e.slug).toUpperCase().replace(/[^A-Z0-9]/g, '')}`, entryCode: '482913', price: '0', status, qrCode: `TKT-${u}:abc`, personalizedMessage: status === 'checked-in' ? `Thank you for taking part in ${e.title}.` : null });
  await db.insert(s.tickets).values([T(ev[0], 'ann'), T(ev[3], 'ann'), T(ev[5], 'ann'), T(ev[6], 'ann', 'checked-in'), T(ev[5], 'vol', 'checked-in'), T(ev[6], 'vol', 'checked-in'), T(ev[6], 'sam', 'expired'), T(ev[0], 'ines'), T(ev[0], 'leo'), T(ev[3], 'noor'), T(ev[3], 'sam')]);
  await db.insert(s.waitlist).values([{ eventId: ev[1].id, userId: 'ines', position: 1 }, { eventId: ev[1].id, userId: 'noor', position: 2 }]);
  await db.insert(s.eventStaff).values({ eventId: ev[5].id, userId: 'vol', role: 'volunteer', permissions: ['scan_tickets'] });
  const S0 = (e: any, i: number, title: string, speakerName: string, track = 'Main Stage') => ({ eventId: e.id, title, speakerName, track, roomLocation: 'Hall A', startTime: new Date(e.startDate.getTime() + i * H), endTime: new Date(e.startDate.getTime() + (i + 1) * H) });
  await db.insert(s.agendaSessions).values([S0(ev[3], 0, 'Opening and team forming', 'Priya Raman'), S0(ev[3], 1, 'Rust in small services', 'Leo Marchetti'), S0(ev[3], 1, 'Design critique for engineers', 'Ines Kaya', 'Design'), S0(ev[0], 0, 'First set', 'Noor Haddad')]);
  const [c, c2] = await db.insert(s.communities).values([{ name: 'Campus Designers', description: 'Weekly critiques, portfolio nights and a shared library of references.', category: 'Design', creatorId: 'org', memberCount: 4 }, { name: 'Late Night Coders', description: 'Pair programming after nine. All levels.', category: 'Technology', creatorId: 'ann', memberCount: 2, isPrivate: true }, { name: 'Field Recordists', description: 'Sound walks around the city, one Sunday a month.', category: 'Music', creatorId: 'leo', memberCount: 9 }]).returning();
  await db.insert(s.communityMembers).values([{ communityId: c.id, userId: 'org', role: 'admin' }, { communityId: c.id, userId: 'ann' }, { communityId: c.id, userId: 'ines' }, { communityId: c2.id, userId: 'ann', role: 'admin' }, { communityId: c2.id, userId: 'sam', role: 'pending' }]);
  const [p] = await db.insert(s.posts).values([{ content: 'Photos from last week are up. Thank you to everyone who stayed to stack chairs.', authorId: 'org', communityId: c.id, likes: 7 }, { content: 'Looking for two people to run the door at the showcase. Free entry and lunch.', authorId: 'ines', likes: 3 }]).returning();
  await db.insert(s.comments).values({ postId: p.id, authorId: 'ann', content: 'The grid talk was excellent.' });
  await db.insert(s.badges).values([{ name: 'First Ticket', description: 'Register for your first event', icon: 'ticket', category: 'events', criteria: { type: 'registration_count', count: 1 } }, { name: 'Regular', description: 'Check in at five events', icon: 'star', category: 'events', criteria: { type: 'attendance_count', count: 5 } }]);
  await db.insert(s.notifications).values(['org', 'ann', 'admin'].flatMap((u) => [{ userId: u, title: 'Registration Confirmed', message: 'Your registration for Riverside Jazz Evening is confirmed.', type: 'success' }, { userId: u, title: 'Doors open at 18:30', message: 'Riverside Jazz Evening starts in 3 days.', type: 'info', read: true }]));
  const [room] = await db.insert(s.chatRooms).values({ name: 'Showcase crew', type: 'group' }).returning();
  await db.insert(s.chatParticipants).values(['ann', 'org', 'ines'].map((userId) => ({ roomId: room.id, userId })));
  await db.insert(s.chatMessages).values([{ roomId: room.id, senderId: 'org', content: 'Load in starts at noon. Side door is open.' }, { roomId: room.id, senderId: 'ann', content: 'I can bring the extension leads.' }]);
  await db.insert(s.follows).values([{ followerId: 'ann', followingId: 'ines' }, { followerId: 'ines', followingId: 'ann' }, { followerId: 'leo', followingId: 'ann' }]);
  await db.insert(s.eventFeedback).values([{ eventId: ev[6].id, userId: 'ann', rating: 5, comment: 'Clear speakers, good questions.' }, { eventId: ev[6].id, userId: 'vol', rating: 4, comment: 'Room was a little cold.' }]);
  await db.insert(s.kanbanTasks).values([['Confirm caterer', 'planning', 'high'], ['Print name badges', 'in-progress', 'medium'], ['Book PA system', 'done', 'low']].map(([content, column, priority], i) => ({ taskId: `t${i}`, content, column, priority, estimatedDuration: '1 day', eventId: ev[3].id, organizerId: 'org' })));
  await db.insert(s.eventSponsors).values({ eventId: ev[3].id, name: 'Northwind Tools', tier: 'gold' });
}
