import 'server-only';
import { and, eq, inArray, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import { aiChatSessions, aiRecommendationCache, authAccounts, authSessions, events, follows, notifications, pushSubscriptions, users } from '@/lib/db/schema';
import { LIVE_STATUSES } from '@/lib/event-options';

/**
 * Removes a person's data when their account is deleted. The row itself stays,
 * because tickets, posts and events point to it.
 */
export async function anonymizeUser(id: string) {
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        name: 'Deleted user',
        email: `deleted-${id}@deleted.invalid`,
        emailVerified: false,
        role: 'attendee',
        image: null, bio: null, skills: null, interests: null, college: null, degree: null, year: null, company: null,
        designation: null, country: null, gender: null, bloodGroup: null, organizationName: null, website: null,
        phone: null, mobile: null, embedding: null, notificationPreferences: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id));
    await tx.delete(authSessions).where(eq(authSessions.userId, id));
    await tx.delete(authAccounts).where(eq(authAccounts.userId, id));
    await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, id));
    await tx.delete(aiChatSessions).where(eq(aiChatSessions.userId, id));
    await tx.delete(aiRecommendationCache).where(eq(aiRecommendationCache.userId, id));
    await tx.delete(notifications).where(eq(notifications.userId, id));
    await tx.delete(follows).where(or(eq(follows.followerId, id), eq(follows.followingId, id)));
    await tx
      .update(events)
      .set({ status: 'draft', updatedAt: new Date() })
      .where(and(eq(events.organizerId, id), inArray(events.status, LIVE_STATUSES)));
  });
}
