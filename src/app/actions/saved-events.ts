'use server';

import { and, desc, eq } from 'drizzle-orm';
import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { events, savedEvents } from '@/lib/db/schema';
import { canViewEvent, requireAuth, requireEventView } from '@/lib/auth-utils';

/** Saves an event for later, or removes it when it was already saved. */
export async function toggleSavedEvent(eventId: string) {
  const user = await requireAuth();
  const removed = await db
    .delete(savedEvents)
    .where(and(eq(savedEvents.eventId, eventId), eq(savedEvents.userId, user.id)))
    .returning();
  if (removed.length === 0) {
    await requireEventView(eventId);
    await db.insert(savedEvents).values({ eventId, userId: user.id }).onConflictDoNothing();
  }
  revalidatePath('/my-events');
  return { saved: removed.length === 0 };
}

export async function isEventSaved(eventId: string) {
  const { userId } = await auth();
  if (!userId) return false;
  return !!(await db.query.savedEvents.findFirst({ where: and(eq(savedEvents.eventId, eventId), eq(savedEvents.userId, userId)) }));
}

export async function getSavedEvents() {
  const user = await requireAuth();
  const rows = await db
    .select({ event: events })
    .from(savedEvents)
    .innerJoin(events, eq(events.id, savedEvents.eventId))
    .where(eq(savedEvents.userId, user.id))
    .orderBy(desc(savedEvents.createdAt));
  // An event can become private or a draft after someone saved it.
  const visible = await Promise.all(rows.map(({ event }) => canViewEvent(event)));
  return rows.filter((_, i) => visible[i]).map(({ event: { embedding: _embedding, ...event } }) => event);
}
