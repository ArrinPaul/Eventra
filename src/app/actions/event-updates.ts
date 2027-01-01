'use server';

import { db } from '@/lib/db';
import { eventUpdates, events, tickets, users } from '@/lib/db/schema';
import { eq, and, desc, inArray } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { requireEventView, validateEventOwnership } from '@/lib/auth-utils';
import { logger } from '@/lib/logger';
import { notify } from '@/lib/notify';
import { wants } from '@/lib/preferences';
import { sendBulkEmail, constructAnnouncementEmail } from '@/core/services/email';
import { reason } from '@/lib/reason';

export async function createEventUpdate(data: {
  eventId: string;
  title: string;
  content: string;
  type?: string;
  sendEmail?: boolean;
  recipientRoles?: string[];
}) {
  // This publishes to — and emails — the event's attendees, so it has to be
  // scoped to that event's organisers.
  const user = await validateEventOwnership(data.eventId);
  if (!user) return { success: false, error: 'Unauthorized' };

  try {
    const event = await db.query.events.findFirst({
      where: eq(events.id, data.eventId),
    });

    if (!event) return { success: false, error: 'Event not found' };

    await db.insert(eventUpdates).values({
      eventId: data.eventId,
      title: data.title,
      content: data.content,
      type: data.type || 'general',
      status: 'published',
      publishedAt: new Date(),
      createdBy: user.id,
      sendEmail: data.sendEmail ?? true,
      emailStats: { sent: 0, delivered: 0, opened: 0, clicked: 0, bounced: 0, failed: 0 },
    });

    const going = and(eq(tickets.eventId, data.eventId), inArray(tickets.status, ['confirmed', 'checked-in']));
    const guests = await db.select({ userId: tickets.userId }).from(tickets).where(going);
    await notify(guests.map(({ userId }) => ({ userId, title: data.title, message: data.content.slice(0, 200), type: 'info', link: `/events/${data.eventId}` })));

    if (data.sendEmail) {
      const attendees = await db
        .select({ name: users.name, email: users.email })
        .from(tickets)
        .innerJoin(users, eq(tickets.userId, users.id))
        .where(and(going, wants('email')));

      const { sent, failed } = await sendBulkEmail(
        attendees.map(({ name, email }) => ({
          to: email,
          ...constructAnnouncementEmail(name || 'Attendee', event.title, `${data.title}\n\n${data.content}`, data.type || 'general'),
        }))
      );
      logger.info(`Sent ${sent} update emails for ${event.title}, ${failed} failed`);
    }

    revalidatePath(`/events/${data.eventId}/notifications`);
    return { success: true };
  } catch (error) {
    logger.error('Failed to create event update', error);
    return { success: false, error: 'Failed to create update' };
  }
}

export async function getEventUpdates(eventId: string) {
  try {
    await requireEventView(eventId);
    const result = await db
      .select()
      .from(eventUpdates)
      .where(eq(eventUpdates.eventId, eventId))
      .orderBy(desc(eventUpdates.createdAt));

    return result;
  } catch (error) {
    logger.error('Failed to fetch event updates', error);
    throw reason('Could not load the updates');
  }
}

export async function deleteEventUpdate(updateId: string) {
  const existing = await db.query.eventUpdates.findFirst({
    where: eq(eventUpdates.id, updateId),
    columns: { eventId: true },
  });
  if (!existing) return { success: false, error: 'Update not found' };

  const user = await validateEventOwnership(existing.eventId);
  if (!user) return { success: false, error: 'Unauthorized' };

  try {
    await db.delete(eventUpdates).where(eq(eventUpdates.id, updateId));
    revalidatePath('/notifications');
    return { success: true };
  } catch (error) {
    logger.error('Failed to delete event update', error);
    return { success: false, error: 'Failed to delete update' };
  }
}
