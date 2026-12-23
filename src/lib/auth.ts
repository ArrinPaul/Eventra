import 'server-only';
import { cache } from 'react';
import { auth as clerkAuth } from '@clerk/nextjs/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { getSettings } from '@/lib/settings';

/** Who is asking, and whether something stops them from using the app. Read once per request. */
export const getViewer = cache(async () => {
  const { userId } = await clerkAuth();
  if (!userId) return { userId: null, blocked: null, banReason: null };

  const [[user], { maintenanceMode }] = await Promise.all([
    db.select({ role: users.role, status: users.status, banReason: users.banReason }).from(users).where(eq(users.id, userId)),
    getSettings(),
  ]);
  const blocked = user?.status === 'banned' ? 'banned' : maintenanceMode && user?.role !== 'admin' ? 'maintenance' : null;
  return { userId, blocked, banReason: user?.banReason ?? null } as const;
});

/**
 * Use this instead of Clerk's `auth`. Clerk knows who someone is, not whether
 * they are banned here. Blocked people count as signed out.
 */
export async function auth(): Promise<{ userId: string | null }> {
  const viewer = await getViewer();
  return { userId: viewer.blocked ? null : viewer.userId };
}
