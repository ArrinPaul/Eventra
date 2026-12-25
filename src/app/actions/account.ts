'use server';

import { and, count, eq } from 'drizzle-orm';
import { anonymizeUser } from '@/lib/anonymize-user';
import { requireAuth } from '@/lib/auth-utils';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';

/** Deletes the caller's own account and signs them out everywhere. */
export async function deleteMyAccount(): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();
  if (user.role === 'admin') {
    const [{ admins }] = await db.select({ admins: count() }).from(users).where(and(eq(users.role, 'admin'), eq(users.status, 'active')));
    if (admins <= 1) return { success: false, error: 'You are the only admin. Make someone else admin first.' };
  }
  await anonymizeUser(user.id);
  return { success: true };
}
