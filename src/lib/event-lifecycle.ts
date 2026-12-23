import 'server-only';

import { and, eq, gt, inArray, isNull, lt, lte, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { events, notifications, rateLimits, stageMessages, stagePresence, tickets, users, waitlist } from '@/lib/db/schema';
import { constructAnnouncementEmail, constructFeedbackEmail, sendBulkEmail, type EmailPayload } from '@/core/services/email';
import { autoPromoteFromWaitlist } from './waitlist';
import { logger } from '@/lib/logger';
import { wants, type Preferences } from '@/lib/preferences';

const getAttendees = (eventId: string, preference: keyof Preferences) =>
  db
    .select({ userId: users.id, name: users.name, email: users.email, wantsEmail: sql<boolean>`${wants(preference)}` })
    .from(tickets)
    .innerJoin(users, eq(tickets.userId, users.id))
    .where(and(eq(tickets.eventId, eventId), inArray(tickets.status, ['confirmed', 'checked-in'])));

type Attendee = Awaited<ReturnType<typeof getAttendees>>[number];

async function tellAttendees(
  eventId: string,
  preference: keyof Preferences,
  notification: { title: string; message: string; link: string },
  toEmail: (attendee: Attendee) => Omit<EmailPayload, 'to'>
) {
  const attendees = await getAttendees(eventId, preference);
  if (attendees.length === 0) return 0;
  await db.insert(notifications).values(attendees.map(({ userId }) => ({ userId, type: 'system', ...notification })));
  return (await sendBulkEmail(attendees.filter((a) => a.wantsEmail).map((attendee) => ({ to: attendee.email, ...toEmail(attendee) })))).sent;
}

const steps = {
  async started() {
    const rows = await db
      .update(events)
      .set({ status: 'active', updatedAt: new Date() })
      .where(and(eq(events.status, 'published'), lte(events.startDate, new Date()), gt(events.endDate, new Date())))
      .returning({ id: events.id });
    return rows.length;
  },

  // The update picks the events and marks them at once, so two runs never email the same people twice.
  async finished() {
    const rows = await db
      .update(events)
      .set({ status: 'completed', updatedAt: new Date() })
      .where(and(inArray(events.status, ['active', 'published']), lte(events.endDate, new Date())))
      .returning({ id: events.id, title: events.title });

    for (const { id, title } of rows) {
      const link = `/events/${id}/feedback`;
      const url = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:9002'}${link}`;
      await tellAttendees(
        id,
        'email',
        { title: `Feedback: ${title}`, message: `We hope you enjoyed ${title}! Share your thoughts with the organizers.`, link },
        ({ name }) => constructFeedbackEmail(name || 'Attendee', title, url)
      );
    }
    return rows.length;
  },

  async reminded() {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const rows = await db
      .update(events)
      .set({ reminderSentAt: new Date() })
      .where(and(eq(events.status, 'published'), isNull(events.reminderSentAt), gt(events.startDate, new Date()), lte(events.startDate, tomorrow)))
      .returning({ id: events.id, title: events.title });

    for (const { id, title } of rows) {
      const message = `${title} starts within the next 24 hours. Have your ticket ready.`;
      await tellAttendees(id, 'eventReminders', { title: `Reminder: ${title}`, message, link: `/events/${id}` }, ({ name }) =>
        constructAnnouncementEmail(name || 'Attendee', title, message, 'reminder')
      );
    }
    return rows.length;
  },

  async expiredReservations() {
    const expired = await db
      .select({ id: waitlist.id, userId: waitlist.userId, eventId: waitlist.eventId })
      .from(waitlist)
      .where(and(eq(waitlist.status, 'reserved'), lt(waitlist.expiresAt, new Date())));

    for (const entry of expired) {
      await db.transaction(async (tx) => {
        await tx.update(waitlist).set({ status: 'expired', updatedAt: new Date() }).where(eq(waitlist.id, entry.id));
        await tx.insert(notifications).values({
          userId: entry.userId,
          title: 'Reservation Expired',
          message: 'Your 24-hour window to claim your waitlist spot has expired.',
          type: 'info',
        });
        // The freed spot must go back into the queue, not disappear.
        await autoPromoteFromWaitlist(entry.eventId, tx);
      });
    }
    return expired.length;
  },

  async cleaned() {
    const yesterday = sql`now() - interval '1 day'`;
    await db.delete(stageMessages).where(lt(stageMessages.createdAt, yesterday));
    await db.delete(stagePresence).where(lt(stagePresence.lastSeen, yesterday));
    await db.delete(rateLimits).where(lt(rateLimits.windowStart, yesterday));
    return 1;
  },
};

export type LifecycleRunResult = { failed: string[] } & Record<keyof typeof steps, number>;

/**
 * Moves events through their life, sends reminders and feedback requests, and
 * cleans up. Called by the scheduled job. A step that fails does not stop the others.
 */
export async function runEventLifecycleSync(): Promise<LifecycleRunResult> {
  const result = { failed: [] as string[] } as LifecycleRunResult;
  for (const [name, run] of Object.entries(steps) as [keyof typeof steps, () => Promise<number>][]) {
    try {
      result[name] = await run();
    } catch (err) {
      logger.error(`[Lifecycle] Step "${name}" failed`, err);
      result.failed.push(name);
    }
  }
  logger.info('[Lifecycle] Finished', result);
  return result;
}
