'use server';

import { and, count, eq } from 'drizzle-orm';
import { anonymizeUser } from '@/lib/anonymize-user';
import { requireAuth } from '@/lib/auth-utils';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { TERMS_VERSION } from '@/lib/legal';

/** Saves that the caller agreed to the terms they were shown, and when. */
export async function agreeToTerms(version: string): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();
  if (version !== TERMS_VERSION) return { success: false, error: 'The terms have just changed. Reload the page to read the new ones.' };
  await db.update(users).set({ termsVersion: version, termsAcceptedAt: new Date() }).where(eq(users.id, user.id));
  return { success: true };
}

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
