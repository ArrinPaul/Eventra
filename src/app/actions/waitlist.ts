'use server';

import { db } from '@/lib/db';
import { waitlist, users } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { requireAuth, validateEventOwnership } from '@/lib/auth-utils';
import { autoPromoteFromWaitlist, fillFreeSeats, isQueued } from '@/lib/waitlist';
import { reason } from '@/lib/reason';

/** 'waiting' in line, 'reserved' while a seat is held, or null. */
export async function getMyWaitlistStatus(eventId: string): Promise<string | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const [entry] = await db.select({ status: waitlist.status }).from(waitlist)
    .where(and(eq(waitlist.eventId, eventId), eq(waitlist.userId, userId), isQueued));
  return entry?.status ?? null;
}

export async function leaveWaitlist(eventId: string): Promise<void> {
  const user = await requireAuth();
  const gone = await db.delete(waitlist)
    .where(and(eq(waitlist.eventId, eventId), eq(waitlist.userId, user.id), isQueued))
    .returning({ status: waitlist.status });
  // A seat that was held for them goes to the next person.
  if (gone[0]?.status === 'reserved') await fillFreeSeats(eventId);
}

/**
 * Get the waitlist for an event
 */
export async function getWaitlistForEvent(eventId: string) {
  await validateEventOwnership(eventId);

  try {
    const result = await db
      .select({
        id: waitlist.id,
        position: waitlist.position,
        status: waitlist.status,
        createdAt: waitlist.createdAt,
        user: {
          id: users.id,
          name: users.name,
          email: users.email,
          image: users.image,
        }
      })
      .from(waitlist)
      .innerJoin(users, eq(waitlist.userId, users.id))
      .where(eq(waitlist.eventId, eventId))
      .orderBy(waitlist.position);

    return result;
  } catch (error) {
    console.error('getWaitlistForEvent Error:', error);
    throw reason('Could not load the list');
  }
}

/**
 * Manually promote a specific attendee from the waitlist
 * (Bypasses queue position if needed, though usually used for next in line)
 */
export async function manualPromoteAttendee(eventId: string, userId: string) {
  await validateEventOwnership(eventId);

  // We reuse the auto-promotion logic but could be extended for specific userId
  // For now, let's keep it simple: promote next available
  return await autoPromoteFromWaitlist(eventId, undefined, userId);
}
