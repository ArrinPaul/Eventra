'use server';

import { and, count, eq, gte, ne, sql } from 'drizzle-orm';
import { requireAuth } from '@/lib/auth-utils';
import { db } from '@/lib/db';
import { activityFeed, posts, tickets } from '@/lib/db/schema';
import { awardXP } from '@/lib/gamification/awards';

const CHALLENGES = [
  { id: 'c-register-3', title: 'Momentum Builder', description: 'Register for 3 events in one month.', target: 3, xpReward: 150 },
  { id: 'c-post-5', title: 'Community Voice', description: 'Write 5 posts.', target: 5, xpReward: 100 },
  { id: 'c-checkin-2', title: 'Show Up Pro', description: 'Check in at 2 events.', target: 2, xpReward: 120 },
];

export type Challenge = (typeof CHALLENGES)[number] & { joined: boolean; completed: boolean; progress: number };

async function countProgress(userId: string, challengeId: string) {
  const mine = eq(tickets.userId, userId);
  const now = new Date();
  const query =
    challengeId === 'c-post-5'
      ? db.select({ n: count() }).from(posts).where(eq(posts.authorId, userId))
      : db
          .select({ n: count() })
          .from(tickets)
          .where(
            challengeId === 'c-checkin-2'
              ? and(mine, eq(tickets.status, 'checked-in'))
              : and(mine, ne(tickets.status, 'cancelled'), gte(tickets.purchaseDate, new Date(now.getFullYear(), now.getMonth(), 1)))
          );
  return (await query)[0].n;
}

/** All challenges with this person's real progress. Pays the reward the first time a joined one is finished. */
export async function getChallenges(): Promise<Challenge[]> {
  const user = await requireAuth();
  const joined = await db
    .select()
    .from(activityFeed)
    .where(and(eq(activityFeed.type, 'challenge_join'), eq(activityFeed.userId, user.id)));

  return Promise.all(
    CHALLENGES.map(async (challenge) => {
      const row = joined.find((r) => r.targetId === challenge.id);
      if (!row) return { ...challenge, joined: false, completed: false, progress: 0 };
      if ((row.metadata as { completed?: boolean } | null)?.completed) {
        return { ...challenge, joined: true, completed: true, progress: challenge.target };
      }

      const progress = Math.min(await countProgress(user.id, challenge.id), challenge.target);
      const completed = progress === challenge.target;
      if (completed) {
        // Only the request that flips the flag pays out.
        const [won] = await db
          .update(activityFeed)
          .set({ metadata: { completed: true } })
          .where(and(eq(activityFeed.id, row.id), sql`coalesce(${activityFeed.metadata}->>'completed', 'false') = 'false'`))
          .returning();
        if (won) await awardXP(user.id, challenge.xpReward, `Challenge: ${challenge.title}`);
      }
      return { ...challenge, joined: true, completed, progress };
    })
  );
}

export async function joinChallenge(challengeId: string) {
  const user = await requireAuth();
  if (!CHALLENGES.some((c) => c.id === challengeId)) return { success: false, error: 'Unknown challenge' };

  const exists = await db.query.activityFeed.findFirst({
    where: and(eq(activityFeed.type, 'challenge_join'), eq(activityFeed.userId, user.id), eq(activityFeed.targetId, challengeId)),
  });
  if (!exists) {
    await db.insert(activityFeed).values({
      userId: user.id,
      actorId: user.id,
      type: 'challenge_join',
      targetId: challengeId,
      content: 'Joined challenge',
      metadata: { completed: false },
    });
  }
  return { success: true };
}
