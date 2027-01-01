'use server';

import { can } from '@/lib/permissions';
import { db } from '@/lib/db';
import { tickets, events, eventStaff, users } from '@/lib/db/schema';
import { eq, and, arrayContains, desc, inArray, sql, or } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { requireAuth, validateStaffPermission } from '@/lib/auth-utils';
import { enforceRateLimit } from '@/lib/rate-limit';
import { awardXP, rewardReferral } from '@/lib/gamification/awards';
import { logActivity } from '@/lib/activity-log';
import { parseQrPayload } from '@/core/utils/crypto';
import { logger } from '@/lib/logger';
import { formatDistanceToNow } from 'date-fns';
import { sendWebhooks } from '@/lib/webhooks';
import { notify } from '@/lib/notify';
import { reason } from '@/lib/reason';

/**
 * Events this person may scan tickets for: their own, ones they co-organize, and
 * ones where they are staff with permission to scan. Admins see all.
 */
export async function getScannerEvents() {
  const user = await requireAuth();

  try {
    const staffed = db
      .select({ id: eventStaff.eventId })
      .from(eventStaff)
      .where(and(
        eq(eventStaff.userId, user.id),
        or(eq(eventStaff.role, 'admin'), sql`${eventStaff.permissions} @> '["scan_tickets"]'::jsonb`)
      ));

    return await db
      .select({
        id: events.id,
        title: events.title,
        registeredCount: events.registeredCount,
        capacity: events.capacity,
        organizerId: events.organizerId,
        startDate: events.startDate,
        endDate: events.endDate,
        status: events.status,
        checkInCount: sql<number>`count(${tickets.id})::int`,
      })
      .from(events)
      .leftJoin(tickets, and(eq(tickets.eventId, events.id), eq(tickets.status, 'checked-in')))
      .where(
        can(user.role, 'manage_platform')
          ? undefined
          : or(eq(events.organizerId, user.id), arrayContains(events.coOrganizerIds, [user.id]), inArray(events.id, staffed))
      )
      .groupBy(events.id)
      .orderBy(desc(events.startDate));
  } catch (error) {
    logger.error('getScannerEvents Error', error);
    throw reason('Could not load your events');
  }
}

const refuse = (error: string, retry = false) => ({ success: false as const, error, retry });

/**
 * Check in one ticket. Problems are returned, not thrown, because Next.js hides
 * thrown messages in production. `retry` is true when trying again later can work.
 *
 * - typed: a person typed the code. Scanned codes must carry a valid signature.
 * - scannedAt: when an offline device scanned it, which can be long before it syncs.
 */
export async function checkInTicket(payload: string, eventId: string, options: { typed?: boolean; scannedAt?: string } = {}) {
  let staffUser;
  try {
    staffUser = await validateStaffPermission(eventId, 'scan_tickets');
  } catch {
    return refuse('You are not allowed to scan tickets for this event');
  }

  const code = payload.trim();
  const { ticketNumber, isValid } = parseQrPayload(code);
  const typedNumber = options.typed && /^TKT-[A-Z0-9-]+$/i.test(code) ? code.toUpperCase() : null;
  const number = isValid ? ticketNumber : typedNumber;
  const isEntryCode = Boolean(options.typed) && /^\d{6}$/.test(code);
  if (!number && !isEntryCode) return refuse('This is not a valid Eventra ticket code');

  try {
    await enforceRateLimit({ userId: staffUser.id, scope: 'ticket-checkin', limit: 120, windowMs: 60_000 });
  } catch {
    return refuse('Too many scans in a minute. Please wait a moment.', true);
  }

  try {
    const ticket = await db.query.tickets.findFirst({
      where: and(eq(tickets.eventId, eventId), number ? eq(tickets.ticketNumber, number) : eq(tickets.entryCode, code)),
      with: { user: true, event: true },
    });
    if (!ticket) return refuse('No ticket with this code exists for this event');

    const { event } = ticket;
    const now = new Date();
    const offlineTime = options.scannedAt ? new Date(options.scannedAt) : null;
    const isOfflineScan = offlineTime !== null && offlineTime < now;
    const scannedAt = isOfflineScan ? offlineTime : now;

    if (scannedAt.getTime() < event.startDate.getTime() - 2 * 60 * 60 * 1000) return refuse('Too early: check-in opens 2 hours before the start');
    if (scannedAt > event.endDate) return refuse('This event has ended');
    if (ticket.status === 'checked-in') {
      return refuse(`Already scanned${ticket.verifiedAt ? ` ${formatDistanceToNow(ticket.verifiedAt)} ago` : ''}`);
    }
    // A ticket can expire between an offline scan and its sync.
    const allowed = isOfflineScan ? ['confirmed', 'expired'] : ['confirmed'];
    if (!allowed.includes(ticket.status)) return refuse(`This ticket is ${ticket.status}`);

    const [updated] = await db
      .update(tickets)
      .set({ status: 'checked-in', verifiedAt: scannedAt, verifiedBy: staffUser.id, updatedAt: now })
      .where(and(eq(tickets.id, ticket.id), inArray(tickets.status, allowed)))
      .returning();
    if (!updated) return refuse('Already scanned on another device');

    sendWebhooks(eventId, 'checkin.completed', { ticketNumber: ticket.ticketNumber, userId: ticket.userId, name: ticket.user.name, checkedInAt: scannedAt });
    await Promise.allSettled([
      awardXP(ticket.userId, 50, `Attending ${event.title}`),
      rewardReferral(ticket.userId),
      logActivity({
        userId: ticket.userId,
        type: 'event_checkin',
        targetId: eventId,
        content: `Checked into ${event.title}`,
        metadata: { ticketNumber: ticket.ticketNumber },
      }),
      notify({
        userId: ticket.userId,
        title: 'How was the event?',
        message: `We hope you're enjoying ${event.title}! Don't forget to share your feedback.`,
        type: 'info',
        link: `/events/${eventId}/feedback`,
      }),
    ]);

    revalidatePath(`/events/${eventId}`);

    return {
      success: true as const,
      ticket: { ...updated, userName: ticket.user.name, userImage: ticket.user.image },
    };
  } catch (error) {
    logger.error('Check-in processing error', error, { scope: 'ticket-checkin' });
    return refuse('Something went wrong. Please try again.', true);
  }
}

/**
 * Mark all un-scanned tickets as expired for an event.
 */
export async function finalizeEvent(eventId: string) {
  await validateStaffPermission(eventId, 'manage_content');

  try {
    const result = await db
      .update(tickets)
      .set({ status: 'expired', updatedAt: new Date() })
      .where(and(
        eq(tickets.eventId, eventId),
        eq(tickets.status, 'confirmed')
      ))
      .returning();

    revalidatePath(`/events/${eventId}`);
    revalidatePath('/check-in-scanner');

    return { success: true, expiredCount: result.length };
  } catch (error: any) {
    logger.error('Finalize Event Error', error);
    throw reason('Failed to finalize event');
  }
}

/**
 * Fetch all confirmed tickets for an event (for offline verification).
 */
export async function getAttendeeList(eventId: string) {
  await validateStaffPermission(eventId, 'scan_tickets');

  try {
    const result = await db
      .select({
        ticketNumber: tickets.ticketNumber,
        entryCode: tickets.entryCode,
        qrCode: tickets.qrCode,
        status: tickets.status,
        userName: users.name,
        userImage: users.image
      })
      .from(tickets)
      .innerJoin(users, eq(tickets.userId, users.id))
      .where(eq(tickets.eventId, eventId));

    return result;
  } catch (error) {
    logger.error('getAttendeeList Error', error);
    return [];
  }
}
