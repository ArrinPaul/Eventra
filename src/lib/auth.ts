import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { eq } from 'drizzle-orm';
import { authServer } from '@/lib/better-auth';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { TERMS_VERSION } from '@/lib/legal';
import { can } from '@/lib/permissions';
import { getSettings } from '@/lib/settings';

/** Who is asking, and whether something stops them from using the app. Read once per request. */
export const getViewer = cache(async () => {
  const session = await authServer.api.getSession({ headers: await headers(), query: { disableRefresh: true } });
  const userId = session?.user.id;
  if (!userId) return { userId: null, blocked: null, banReason: null };

  const [[user], { maintenanceMode }] = await Promise.all([
    db.select({ role: users.role, status: users.status, banReason: users.banReason }).from(users).where(eq(users.id, userId)),
    getSettings(),
  ]);
  const blocked = user?.status === 'banned' ? 'banned' : maintenanceMode && !can(user?.role, 'manage_platform') ? 'maintenance' : null;
  return { userId, blocked, banReason: user?.banReason ?? null } as const;
});

/** Whether someone agreed to the current terms. */
export async function hasAgreed(userId: string): Promise<boolean> {
  const [user] = await db.select({ version: users.termsVersion }).from(users).where(eq(users.id, userId));
  return user?.version === TERMS_VERSION;
}

/** The signed-in person. Someone who is banned, or locked out by maintenance, counts as signed out. */
export async function auth(): Promise<{ userId: string | null }> {
  const viewer = await getViewer();
  return { userId: viewer.blocked ? null : viewer.userId };
}
