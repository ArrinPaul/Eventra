'use server';

import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { tickets, users } from '@/lib/db/schema';
import { requireAuth } from '@/lib/auth-utils';
import { enforceRateLimit } from '@/lib/rate-limit';

const codeOf = (userId: string) => userId.slice(-8);

const hasCheckedIn = async (userId: string) =>
  Boolean(await db.query.tickets.findFirst({ where: and(eq(tickets.userId, userId), eq(tickets.status, 'checked-in')), columns: { id: true } }));

/** The user's own code, and whether they can still enter a friend's. */
export async function getReferral() {
  const user = await requireAuth();
  const [row] = await db.select({ referredBy: users.referredBy }).from(users).where(eq(users.id, user.id));
  return { code: codeOf(user.id), canEnterCode: !row?.referredBy && !(await hasCheckedIn(user.id)) };
}

/** Remembers who invited the user. Both get points at the user's first check-in. */
export async function enterReferralCode(input: string): Promise<{ success: true } | { success: false; error: string }> {
  const user = await requireAuth();
  await enforceRateLimit({ userId: user.id, scope: 'referral', limit: 10, windowMs: 60_000 });

  const code = String(input).trim();
  if (code.length !== 8) return { success: false, error: 'The code has 8 characters.' };
  if (await hasCheckedIn(user.id)) return { success: false, error: 'You can only use a code before your first check-in.' };

  const [friend] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(sql`right(${users.id}, 8)`, code), ne(users.id, user.id)))
    .limit(1);
  if (!friend) return { success: false, error: 'Nobody has this code.' };

  const saved = await db
    .update(users)
    .set({ referredBy: friend.id })
    .where(and(eq(users.id, user.id), isNull(users.referredBy)))
    .returning({ id: users.id });
  return saved.length ? { success: true } : { success: false, error: 'You already used a code.' };
}
