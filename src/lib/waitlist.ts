import 'server-only';

import { and, count, eq, gt, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { events, users, waitlist } from '@/lib/db/schema';
import { notify } from '@/lib/notify';

/** People who are in line for a seat or hold a reservation that has not run out. */
export const isQueued = or(
  eq(waitlist.status, 'waiting'),
  and(eq(waitlist.status, 'reserved'), gt(waitlist.expiresAt, sql`now()`))
);

/** Offers every free seat to the next people in line, for example after the capacity went up. */
export async function fillFreeSeats(eventId: string) {
  await db.transaction(async (tx) => {
    const [event] = await tx.select().from(events).where(eq(events.id, eventId)).for('update');
    if (!event?.waitlistEnabled) return;
    const [reserved] = await tx
      .select({ count: count() })
      .from(waitlist)
      .where(and(eq(waitlist.eventId, eventId), eq(waitlist.status, 'reserved'), isQueued));

    let free = event.capacity === -1 ? Infinity : event.capacity - event.registeredCount - reserved.count;
    while (free-- > 0 && (await autoPromoteFromWaitlist(eventId, tx)));
  });
}

/**
 * Promote the next person from waitlist (Reservation model)
 * Grants the user a 24-hour window to claim their spot.
 * If targetUserId is provided, it attempts to promote that specific user.
 */
export async function autoPromoteFromWaitlist(eventId: string, tx?: any, targetUserId?: string) {
  // Internal helper, always invoked from an already-authenticated action or a
  // trusted system job (the lifecycle cron) — it doesn't use the caller's
  // identity for anything, so it must not require one.
  const executePromotion = async (transaction: any) => {
    // 1. Find the person to promote
    const query = transaction
      .select({
        id: waitlist.id,
        userId: waitlist.userId,
        user: {
          id: users.id,
          name: users.name,
          email: users.email
        }
      })
      .from(waitlist)
      .innerJoin(users, eq(waitlist.userId, users.id));
    
    if (targetUserId) {
      query.where(and(eq(waitlist.eventId, eventId), eq(waitlist.userId, targetUserId), eq(waitlist.status, 'waiting')));
    } else {
      query.where(and(eq(waitlist.eventId, eventId), eq(waitlist.status, 'waiting'))).orderBy(waitlist.position);
    }

    const nextInLine = await query.limit(1);

    if (nextInLine.length === 0) return null;

    const entry = nextInLine[0];
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24); // 24-hour window

    // 2. Mark waitlist entry as reserved
    await transaction
      .update(waitlist)
      .set({ 
        status: 'reserved', 
        expiresAt: expiresAt 
      })
      .where(eq(waitlist.id, entry.id));

    // 3. Notify the user
    await notify({
      userId: entry.userId,
      title: 'A seat is free for you',
      message: `A spot opened up for your waitlisted event. You have 24 hours to claim it before it goes to the next person.`,
      type: 'achievement',
      link: `/events/${eventId}/claim-spot`
    }, transaction);

    return entry.userId;
  };

  if (tx) return await executePromotion(tx);
  return await db.transaction(async (t) => await executePromotion(t));
}
