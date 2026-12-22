'use server';

import { db } from '@/lib/db';
import { activityFeed, users } from '@/lib/db/schema';
import { auth } from '@clerk/nextjs/server';
import { and, eq, desc, inArray } from 'drizzle-orm';

/**
 * The caller's own activity. This table also stores webhook secrets, admin
 * settings and post reports, so it must never be readable for other users.
 */
export async function getActivityFeed(limit = 50) {
  const { userId } = await auth();
  if (!userId) return [];

  try {
    const results = await db
      .select({
        activity: activityFeed,
        user: {
          id: users.id,
          name: users.name,
          image: users.image,
        },
      })
      .from(activityFeed)
      .innerJoin(users, eq(activityFeed.userId, users.id))
      .where(and(
        eq(activityFeed.userId, userId),
        inArray(activityFeed.type, ['registration', 'post', 'comment', 'event_created', 'event_checkin', 'badge_awarded', 'community_joined']),
      ))
      .orderBy(desc(activityFeed.createdAt))
      .limit(limit);

    return results;
  } catch (error) {
    console.error('Failed to fetch activity feed:', error);
    return [];
  }
}

