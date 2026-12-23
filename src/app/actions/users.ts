'use server';

import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { and, eq, desc, not, inArray, ilike, or } from 'drizzle-orm';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { logger } from '@/lib/logger';
import { syncUserToClerk } from '@/lib/clerk-sync';
import { requireAuth } from '@/lib/auth-utils';
import { preferencesSchema, wants, type Preferences } from '@/lib/preferences';


export async function getUserById(id: string) {
  const { userId } = await auth();
  if (!userId) return null;

  try {
    const user = await db.query.users.findFirst({
      where: eq(users.id, id),
      // Any signed-in user can call this, so contact and health details stay out.
      columns: { id: true, name: true, image: true, role: true, bio: true, createdAt: true },
    });
    return user || null;
  } catch (error) {
    logger.error('getUserById Error', error);
    return null;
  }
}

export async function searchUsers(query: string) {
  const { userId } = await auth();
  if (!userId) return [];
  if (!query || query.trim().length < 2) return [];

  try {
    // Only directory-safe columns: this is reachable by any signed-in user.
    const results = await db
      .select({
        id: users.id,
        name: users.name,
        image: users.image,
        role: users.role,
        bio: users.bio,
        interests: users.interests,
      })
      .from(users)
      .where(and(
        wants('publicProfile'),
        or(
          ilike(users.name, `%${query}%`),
          ilike(users.email, `%${query}%`)
        )
      ))
      .limit(10);
    return results;
  } catch (error) {
    logger.error('searchUsers Error', error);
    return [];
  }
}

export async function getPreferences(): Promise<Preferences> {
  const user = await requireAuth();
  return preferencesSchema.parse(user.notificationPreferences ?? {});
}

export async function savePreferences(input: Preferences) {
  const user = await requireAuth();
  await db
    .update(users)
    .set({ notificationPreferences: preferencesSchema.parse(input), updatedAt: new Date() })
    .where(eq(users.id, user.id));
}

const userUpdateSchema = z.object({
  name: z.string().nullable().optional(),
  image: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  skills: z.array(z.string()).nullable().optional(),
  interests: z.string().nullable().optional(),
  college: z.string().nullable().optional(),
  degree: z.string().nullable().optional(),
  year: z.number().nullable().optional(),
  company: z.string().nullable().optional(),
  designation: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  gender: z.string().nullable().optional(),
  bloodGroup: z.string().nullable().optional(),
  organizationName: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  mobile: z.string().nullable().optional(),
  // Only ever switched on: switching it off would allow picking a role again.
  onboardingCompleted: z.literal(true).optional().catch(undefined),
  role: z.enum(['student', 'professional', 'organizer']).optional().catch(undefined),
});

export async function updateUserDetails(id: string, data: any) {
  const { userId } = await auth();
  if (!userId) {
    return { success: false, error: 'Authentication required', user: null };
  }

  // Ensure user is updating their own profile, or is an admin
  let isAuthorized = userId === id;
  if (!isAuthorized) {
    const caller = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });
    if (caller && caller.role === 'admin') {
      isAuthorized = true;
    }
  }

  if (!isAuthorized) {
    return { success: false, error: 'Unauthorized', user: null };
  }

  const validated = userUpdateSchema.safeParse(data);
  if (!validated.success) {
    return { success: false, error: 'Invalid profile data', user: null };
  }

  try {
    // If user might not exist, we need their email for the initial insert
    let email = '';
    const existingUser = await db.query.users.findFirst({
      where: eq(users.id, id),
      columns: { email: true, role: true, onboardingCompleted: true }
    });

    if (existingUser) {
      email = existingUser.email;
    } else {
      const { currentUser } = await import('@clerk/nextjs/server');
      const clerkUser = await currentUser();
      email = clerkUser?.emailAddresses[0]?.emailAddress || '';
    }

    // The role is chosen once, during signup. Later only an admin can change it.
    const { role, ...profile } = validated.data;
    const mayChooseRole = userId === id && !existingUser?.onboardingCompleted && (existingUser?.role ?? 'attendee') === 'attendee';
    const changes = { ...profile, ...(role && mayChooseRole ? { role } : {}), updatedAt: new Date() };

    const [updated] = await db
      .insert(users)
      .values({
        id: id,
        email: email,
        ...changes,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: changes,
      })
      .returning();

    if (updated && validated.data.onboardingCompleted) await syncUserToClerk(updated);

    return { success: true, user: updated };
  } catch (error) {
    logger.error('updateUserDetails Error', error);
    return { success: false, error: 'Database update failed', user: null };
  }
}

export async function getLeaderboard(limit = 50) {
  const { userId } = await auth();
  if (!userId) return [];

  const take = Math.min(Math.max(1, limit), 100);

  try {
    const results = await db
      .select({
        id: users.id,
        name: users.name,
        image: users.image,
        role: users.role,
        points: users.points,
        level: users.level,
        xp: users.xp,
      })
      .from(users)
      .where(not(inArray(users.role, ['admin', 'organizer'])))
      .orderBy(desc(users.points))
      .limit(take);
    return results;
  } catch (error) {
    logger.error('getLeaderboard Error', error);
    return [];
  }
}
