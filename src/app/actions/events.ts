'use server';

import { db } from '@/lib/db';
import { contains } from '@/lib/db/contains';
import { events, tickets, users, waitlist } from '@/lib/db/schema';
import { eq, desc, and, or, inArray, sql, getTableColumns, asc, gte, arrayContains } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { can } from '@/lib/permissions';
import { canViewEvent, requireEventOwner, validateEventOwnership, requirePermission } from '@/lib/auth-utils';
import { auth } from '@/lib/auth';
import { generateEmbedding } from '@/lib/ai';
import { RRule } from 'rrule';
import { z } from 'zod';

import { logActivity } from '@/lib/activity-log';
import { awardXP } from '@/lib/gamification/awards';
import { LIVE_STATUSES } from '@/lib/event-options';
import { fillFreeSeats } from '@/lib/waitlist';
import { runLater } from '@/lib/background';
import { sendWebhooks } from '@/lib/webhooks';
import { constructAnnouncementEmail, sendBulkEmail } from '@/core/services/email';
import { notify } from '@/lib/notify';

export type ActionResponse<T> = {
  success: boolean;
  data?: T;
  error?: string | any;
};

// --- SCHEMAS ---

const eventDate = z.union([z.string(), z.number(), z.date()]).pipe(z.coerce.date());

const eventSchema = z.object({
  title: z.string().min(3).max(100),
  description: z.string().min(10),
  startDate: eventDate,
  endDate: eventDate,
  category: z.string(),
  type: z.enum(['physical', 'virtual', 'hybrid']).default('physical'),
  location: z.any(),
  capacity: z.number().int().min(-1),
  isRecurring: z.boolean().default(false),
  recurrenceRule: z.string().optional(),
  waitlistEnabled: z.boolean().default(false),
  visibility: z.enum(['public', 'private', 'unlisted']).default('public'),
  imageUrl: z.string().url().optional().or(z.literal('')),
  coOrganizerIds: z.array(z.string()).optional(),
  status: z.enum(['draft', 'published']).optional(),
  targetAudience: z.enum(['Student', 'Professional', 'Both']).optional(),
});

const END_BEFORE_START = 'The event must end after it starts.';

const firstError = (error: z.ZodError) => `${error.issues[0].path.join('.')}: ${error.issues[0].message}`;

// The embedding is 768 numbers per event that no page needs.
const { embedding: _embedding, ...eventColumns } = getTableColumns(events);

// --- ACTIONS ---

/**
 * Fetch events with optimized filtering
 */
export async function getEvents(filters?: {
  category?: string;
  search?: string;
  limit?: number;
  offset?: number;
  type?: string;
  organizerId?: string;
  status?: string;
  dateRange?: string; // 'today', 'this-week', 'this-month'
}) {
  try {
    const conditions = [];

    // Only live, public events are browsable, and a caller cannot widen that by
    // passing a status. Organizers also see their own drafts and private events.
    const { userId: callerId } = await auth();
    const isOwnListing = Boolean(filters?.organizerId && callerId && filters.organizerId === callerId);
    if (isOwnListing) {
      if (filters?.status) conditions.push(eq(events.status, filters.status));
    } else {
      conditions.push(inArray(events.status, LIVE_STATUSES));
      conditions.push(eq(events.visibility, 'public'));
      conditions.push(gte(events.endDate, new Date()));
    }

    if (filters?.organizerId) {
      conditions.push(eq(events.organizerId, filters.organizerId));
    }

    if (filters?.category && filters.category !== 'All') {
      conditions.push(eq(events.category, filters.category));
    }

    if (filters?.type) {
      conditions.push(eq(events.type, filters.type as any));
    }

    if (filters?.search) {
      conditions.push(
        or(
          contains(events.title, filters.search),
          contains(events.description, filters.search)
        )
      );
    }
    
    if (filters?.dateRange) {
      const now = new Date();
      if (filters.dateRange === 'today') {
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        conditions.push(sql`${events.startDate} >= ${now.toISOString()} AND ${events.startDate} < ${tomorrow.toISOString()}`);
      } else if (filters.dateRange === 'this-week') {
        const nextWeek = new Date(now);
        nextWeek.setDate(nextWeek.getDate() + 7);
        conditions.push(sql`${events.startDate} >= ${now.toISOString()} AND ${events.startDate} < ${nextWeek.toISOString()}`);
      } else if (filters.dateRange === 'this-month') {
        const nextMonth = new Date(now);
        nextMonth.setMonth(nextMonth.getMonth() + 1);
        conditions.push(sql`${events.startDate} >= ${now.toISOString()} AND ${events.startDate} < ${nextMonth.toISOString()}`);
      }
    }

    const result = await db.select(eventColumns).from(events)
      .where(and(...conditions))
      .orderBy(isOwnListing ? desc(events.startDate) : asc(events.startDate))
      .limit(filters?.limit || 50)
      .offset(filters?.offset || 0);

    return result;
  } catch (error) {
    console.error('getEvents Error:', error);
    // An empty list would tell people there are no events.
    throw reason('Events could not be loaded.');
  }
}

/**
 * Fetch events for calendar view (published only)
 */
export async function getCalendarEvents() {
  try {
    const result = await db.select(eventColumns).from(events)
      .where(and(inArray(events.status, LIVE_STATUSES), eq(events.visibility, 'public')))
      .orderBy(events.startDate);
    return result;
  } catch (error) {
    console.error('getCalendarEvents Error:', error);
    return [];
  }
}

/**
 * Fetch a single event by ID
 */
export async function getEventById(id: string) {
  try {
    const event = await db.query.events.findFirst({
      where: eq(events.id, id),
      columns: { embedding: false },
    });

    return event && (await canViewEvent(event)) ? event : null;
  } catch (error) {
    console.error('getEventById Error:', id, error);
    return null;
  }
}

import { slugify } from '@/core/utils/slugify';
import { reason } from '@/lib/reason';

/**
 * Create a new event
 */
export async function createEvent(rawInput: any): Promise<ActionResponse<any>> {
  const user = await requirePermission('run_events');
  
  const validated = eventSchema.safeParse(rawInput);
  if (!validated.success) {
    return { success: false, error: firstError(validated.error) };
  }

  const data = validated.data;
  if (data.endDate <= data.startDate) return { success: false, error: END_BEFORE_START };

  try {
    const slug = `${slugify(data.title)}-${Math.random().toString(36).substring(2, 7)}`;

    const newEvent = await db.insert(events).values({
      ...data,
      slug,
      location: data.location || { venue: 'TBD' },
      organizerId: user.id,
      status: data.status ?? 'published',
    }).returning();

    const parentEvent = newEvent[0];

    // Background tasks
    await logActivity({
      userId: user.id,
      type: 'event_created',
      targetId: parentEvent.id,
      content: parentEvent.title,
      metadata: { category: parentEvent.category }
    }).catch(console.error);

    await awardXP(user.id, 100, 'Creating an event').catch(console.error);
    runLater(() => updateEventEmbedding(parentEvent.id));

    if (data.isRecurring && data.recurrenceRule) {
      await generateRecurringInstances(parentEvent.id, data.recurrenceRule).catch(console.error);
    }

    revalidatePath('/explore');
    revalidatePath('/organizer');
    
    return { success: true, data: parentEvent };
  } catch (error) {
    console.error('createEvent Error:', error);
    return { success: false, error: 'Database operation failed' };
  }
}

/**
 * Helper to generate child instances for a recurring event
 */
export async function generateRecurringInstances(parentId: string, ruleString: string) {
  await validateEventOwnership(parentId);

  const parent = await db.query.events.findFirst({ where: eq(events.id, parentId) });
  if (!parent) return;

  try {
    const rule = RRule.fromString(ruleString);
    const now = new Date();
    const threeMonthsFromNow = new Date();
    threeMonthsFromNow.setMonth(now.getMonth() + 3);
    
    const dates = rule.between(now, threeMonthsFromNow, true).slice(1, 13);
    if (dates.length === 0) return;

    const duration = parent.endDate.getTime() - parent.startDate.getTime();

    const instances = dates.map(date => {
      const { id: _id, slug: _slug, ...rest } = parent;
      return {
        ...rest,
        // `slug` is unique, so every instance needs its own.
        slug: `${slugify(parent.title)}-${Math.random().toString(36).substring(2, 9)}`,
        startDate: date,
        endDate: new Date(date.getTime() + duration),
        isRecurring: false,
        parentEventId: parent.id,
        registeredCount: 0,
        externalId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        embedding: null,
        reminderSentAt: null,
      };
    });

    await db.insert(events).values(instances as any);
  } catch (error) {
    console.error('generateRecurringInstances Error:', error);
  }
}

/**
 * Update event
 */
export async function updateEvent(id: string, rawInput: any): Promise<ActionResponse<any>> {
  const user = await validateEventOwnership(id);

  const validated = eventSchema.partial().safeParse(rawInput);
  if (!validated.success) {
    return { success: false, error: firstError(validated.error) };
  }

  const data = validated.data;

  try {
    const [current] = await db
      .select({ organizerId: events.organizerId, status: events.status, title: events.title, location: events.location, startDate: events.startDate, endDate: events.endDate, capacity: events.capacity, registeredCount: events.registeredCount, organizerRole: users.role })
      .from(events)
      .innerJoin(users, eq(users.id, events.organizerId))
      .where(eq(events.id, id));

    // Otherwise co-organizers could remove each other.
    if (data.coOrganizerIds && current.organizerId !== user.id && !can(user.role, 'manage_platform')) {
      return { success: false, error: 'Only the organizer chooses the co-organizers.' };
    }
    if ((data.endDate ?? current.endDate) <= (data.startDate ?? current.startDate)) {
      return { success: false, error: END_BEFORE_START };
    }
    // -1 means no limit.
    if (data.capacity !== undefined && data.capacity !== current.capacity && data.capacity >= 0 && data.capacity < current.registeredCount) {
      return { success: false, error: `${current.registeredCount} people are already registered, so the capacity cannot be lower than that.` };
    }
    if (data.status && data.status !== current.status) {
      // Cancelled, suspended, running and finished events do not go back to draft or published here.
      if (!['draft', 'published'].includes(current.status)) {
        return { success: false, error: `The status of a ${current.status} event cannot be changed.` };
      }
      if (data.status === 'published' && !['organizer', 'admin'].includes(current.organizerRole)) {
        return { success: false, error: 'Only organizers can publish events.' };
      }
    }

    const updateData = {
      ...data,
      updatedAt: new Date(),
      // A new date needs a new reminder.
      ...(data.startDate && data.startDate.getTime() !== current.startDate.getTime() ? { reminderSentAt: null } : {}),
    };

    const result = await db
      .update(events)
      .set(updateData)
      .where(eq(events.id, id))
      .returning();

    if (data.capacity !== undefined && data.capacity !== current.capacity) await fillFreeSeats(id);

    const venue = (location: unknown) => (location as { venue?: string } | null)?.venue;
    const moved = (data.startDate && data.startDate.getTime() !== current.startDate.getTime())
      || (data.endDate && data.endDate.getTime() !== current.endDate.getTime())
      || (data.location !== undefined && venue(data.location) !== venue(current.location));
    if (moved && LIVE_STATUSES.includes(current.status)) runLater(() => tellGuestsOfChange(id, data.title ?? current.title));

    if (data.title || data.description) {
      runLater(() => updateEventEmbedding(id));
    }

    revalidatePath('/explore');
    revalidatePath(`/events/${id}`);
    revalidatePath('/organizer');
    
    return { success: true, data: result[0] };
  } catch (error) {
    console.error('updateEvent Error:', error);
    return { success: false, error: 'Database operation failed' };
  }
}

async function tellGuestsOfChange(id: string, title: string) {
  const guests = await db
    .select({ userId: users.id, name: users.name, email: users.email })
    .from(tickets)
    .innerJoin(users, eq(tickets.userId, users.id))
    .where(and(eq(tickets.eventId, id), inArray(tickets.status, ['confirmed', 'checked-in'])));
  if (guests.length === 0) return;
  const message = `The time or place of ${title} changed. Open the event to see the new details.`;
  await notify(guests.map(({ userId }) => ({ userId, title: 'Event changed', message, type: 'alert', link: `/events/${id}` })));
  await sendBulkEmail(guests.map(({ name, email }) => {
    const mail = constructAnnouncementEmail(name || 'Attendee', title, message, 'general');
    return { to: email, ...mail, subject: `Time or place changed: ${mail.subject}` };
  }));
}

/**
 * Deletes an event nobody registered for. An event with tickets is cancelled
 * instead, and its attendees are told.
 */
export async function deleteEvent(id: string): Promise<{ success: boolean; cancelled?: boolean; error?: string }> {
  await requireEventOwner(id);

  try {
    const { cancelled, title, attendees } = await db.transaction(async (tx) => {
      const [event] = await tx.select({ title: events.title, status: events.status }).from(events).where(eq(events.id, id)).for('update');
      const holders = await tx
        .select({ userId: users.id, name: users.name, email: users.email, status: tickets.status })
        .from(tickets)
        .innerJoin(users, eq(tickets.userId, users.id))
        .where(eq(tickets.eventId, id));

      if (holders.length === 0) {
        await tx.delete(events).where(eq(events.id, id));
        return { cancelled: false, title: event.title, attendees: [] };
      }
      if (event.status === 'completed') throw new Error('FINISHED');

      await tx.update(events).set({ status: 'cancelled', updatedAt: new Date() }).where(eq(events.id, id));
      await tx.update(tickets).set({ status: 'cancelled', updatedAt: new Date() }).where(and(eq(tickets.eventId, id), eq(tickets.status, 'confirmed')));
      await tx.delete(waitlist).where(eq(waitlist.eventId, id));
      return { cancelled: true, title: event.title, attendees: holders.filter((h) => h.status === 'confirmed') };
    });

    if (cancelled) sendWebhooks(id, 'event.cancelled', { title });
    if (attendees.length > 0) {
      const message = `${title} was cancelled by the organizer. Your ticket is no longer valid.`;
      await notify(attendees.map(({ userId }) => ({ userId, title: 'Event cancelled', message, type: 'alert' })));
      await sendBulkEmail(attendees.map(({ name, email }) => ({ to: email, ...constructAnnouncementEmail(name || 'Attendee', title, message, 'urgent') })));
    }

    revalidatePath('/explore');
    revalidatePath('/organizer');
    return { success: true, cancelled };
  } catch (error) {
    if (error instanceof Error && error.message === 'FINISHED') {
      return { success: false, error: 'A finished event with attendees cannot be deleted.' };
    }
    console.error('deleteEvent Error:', error);
    return { success: false, error: 'Database operation failed' };
  }
}

/**
 * Clone an existing event
 */
export async function cloneEvent(id: string) {
  const user = await validateEventOwnership(id);

  try {
    const originalEvent = await db.query.events.findFirst({
      where: eq(events.id, id)
    });

    if (!originalEvent) return { success: false, error: 'Original event not found' };

    const { id: _, slug: __, createdAt: ___, updatedAt: ____, embedding: _____, ...cloneData } = originalEvent;

    const clonedEvent = await db.insert(events).values({
      ...cloneData,
      // `slug` and `externalId` are unique per event; the clone needs its own.
      slug: `${slugify(originalEvent.title)}-${Math.random().toString(36).substring(2, 7)}`,
      title: `${originalEvent.title} (Clone)`,
      status: 'draft',
      organizerId: user.id,
      externalId: null,
      registeredCount: 0,
      reminderSentAt: null,
    } as any).returning();

    revalidatePath('/organizer');
    
    return { success: true, id: clonedEvent[0].id };
  } catch (error) {
    console.error('Failed to clone event:', error);
    return { success: false, error: 'Database operation failed' };
  }
}

/**
 * Store embedding for an event
 */
async function updateEventEmbedding(eventId: string) {
  try {
    const event = await db.query.events.findFirst({
      where: eq(events.id, eventId)
    });

    if (!event) return;

    const contentToEmbed = `${event.title} ${event.category} ${event.description}`;
    const embeddingResponse = await generateEmbedding(contentToEmbed);
    const vectorData = embeddingResponse?.[0]?.embedding;

    if (!vectorData) {
      console.warn('updateEventEmbedding skipped: embedding provider returned empty vector');
      return;
    }

    await db
      .update(events)
      .set({ embedding: vectorData })
      .where(eq(events.id, eventId));
  } catch (error) {
    console.error('updateEventEmbedding Error:', error);
  }
}


/** Every event the signed-in organizer runs, alone or with others, in any state. Newest first. */
export async function getManagedEvents() {
  const user = await requirePermission('run_events');
  return db
    .select(eventColumns)
    .from(events)
    .where(or(eq(events.organizerId, user.id), arrayContains(events.coOrganizerIds, [user.id])))
    .orderBy(desc(events.startDate))
    // shortcut: no paging, add it when an organizer passes 500 events.
    .limit(500);
}
