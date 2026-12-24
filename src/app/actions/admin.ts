'use server';

import { db } from '@/lib/db';
import { users, events, activityFeed } from '@/lib/db/schema';
import { and, desc, eq, ilike, or, inArray, sql } from 'drizzle-orm';
import { validateRole } from '@/lib/auth-utils';
import { syncUserToClerk } from '@/lib/clerk-sync';
import { LIVE_STATUSES } from '@/lib/event-options';
import { getSettings, settingsSchema, type SystemSettings } from '@/lib/settings';
import { z } from 'zod';

export type ActionResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type AdminUserRow = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  status: string;
  points: number;
  level: number;
  image?: string | null;
  createdAt: Date;
};

export async function listAdminUsers(filters?: {
  search?: string;
  role?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ users: AdminUserRow[]; totalCount: number; bannedCount: number }> {
  await validateRole(['admin']);

  const page = filters?.page ?? 1;
  const pageSize = filters?.pageSize ?? 50;
  const offset = (page - 1) * pageSize;

  try {
    const conditions = [];
    if (filters?.search) {
      conditions.push(or(ilike(users.name, `%${filters.search}%`), ilike(users.email, `%${filters.search}%`)));
    }
    if (filters?.role && filters.role !== 'all') {
      conditions.push(eq(users.role, filters.role));
    }

    const whereClause = conditions.length ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int`, banned: sql<number>`(count(*) filter (where ${users.status} = 'banned'))::int` })
      .from(users)
      .where(whereClause);

    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        status: users.status,
        points: users.points,
        level: users.level,
        image: users.image,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(whereClause)
      .orderBy(desc(users.createdAt))
      .limit(pageSize)
      .offset(offset);

    return { users: rows, totalCount: countResult.count, bannedCount: countResult.banned };
  } catch (error) {
    console.error('listAdminUsers Error:', error);
    return { users: [], totalCount: 0, bannedCount: 0 };
  }
}

export async function getUsersByEmails(emails: string[]): Promise<AdminUserRow[]> {
  await validateRole(['organizer', 'admin']);
  if (!emails.length) return [];
  try {
    return await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        status: users.status,
        points: users.points,
        level: users.level,
        image: users.image,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(inArray(users.email, emails));
  } catch (error) {
    console.error('getUsersByEmails Error:', error);
    return [];
  }
}

export async function getUsersByIds(ids: string[]): Promise<AdminUserRow[]> {
  await validateRole(['organizer', 'admin']);
  if (!ids.length) return [];
  try {
    return await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        status: users.status,
        points: users.points,
        level: users.level,
        image: users.image,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(inArray(users.id, ids));
  } catch (error) {
    console.error('getUsersByIds Error:', error);
    return [];
  }
}

export async function getUserByEmail(email: string): Promise<AdminUserRow | null> {
  await validateRole(['organizer', 'admin']);
  try {
    const results = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        status: users.status,
        points: users.points,
        level: users.level,
        image: users.image,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    return results[0] || null;
  } catch (error) {
    console.error('getUserByEmail Error:', error);
    return null;
  }
}

const roleSchema = z.enum(['attendee', 'student', 'professional', 'speaker', 'vendor', 'organizer', 'admin']);

/**
 * Taking the organizer role away also unpublishes that person's events. People
 * who registered keep their tickets.
 */
export async function updateAdminUserRole(userId: string, role: string): Promise<{ success: boolean; error?: string }> {
  const admin = await validateRole(['admin']);
  const parsed = roleSchema.safeParse(role);
  if (!parsed.success) return { success: false, error: 'Unknown role' };
  if (userId === admin.id) return { success: false, error: 'You cannot change your own role' };

  try {
    const updated = await db.transaction(async (tx) => {
      const [user] = await tx
        .update(users)
        .set({ role: parsed.data, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning({ id: users.id, role: users.role, onboardingCompleted: users.onboardingCompleted });
      if (user && user.role !== 'organizer' && user.role !== 'admin') {
        await tx
          .update(events)
          .set({ status: 'draft', updatedAt: new Date() })
          .where(and(eq(events.organizerId, userId), inArray(events.status, LIVE_STATUSES)));
      }
      return user;
    });
    if (!updated) return { success: false, error: 'User not found' };

    // The server already uses the new role. This updates what the browser and the admin pages see.
    await syncUserToClerk(updated);
    return { success: true };
  } catch (error) {
    console.error('updateAdminUserRole Error:', error);
    return { success: false, error: 'The change was not fully saved. Please try again.' };
  }
}

export async function listModerationEvents(filters?: {
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  await validateRole(['admin']);

  const page = filters?.page ?? 1;
  const pageSize = filters?.pageSize ?? 20;
  const offset = (page - 1) * pageSize;

  try {
    return await db
      .select({
        id: events.id,
        title: events.title,
        description: events.description,
        status: events.status,
        category: events.category,
        capacity: events.capacity,
        organizerId: events.organizerId,
        createdAt: events.createdAt,
      })
      .from(events)
      .where(filters?.status && filters.status !== 'all' ? eq(events.status, filters.status as any) : undefined)
      .orderBy(desc(events.createdAt))
      .limit(pageSize)
      .offset(offset);
  } catch (error) {
    console.error('listModerationEvents Error:', error);
    throw new Error('Could not load the events');
  }
}

export async function moderateEventStatus(eventId: string, action: 'approve' | 'reject' | 'suspend') {
  await validateRole(['admin']);

  const nextStatus = action === 'approve' ? 'published' : action === 'reject' ? 'cancelled' : 'suspended';

  try {
    const [updated] = await db
      .update(events)
      .set({ status: nextStatus as any, updatedAt: new Date() })
      .where(eq(events.id, eventId))
      .returning({ id: events.id, status: events.status });

    return { success: !!updated, event: updated ?? null };
  } catch (error) {
    console.error('moderateEventStatus Error:', error);
    return { success: false, event: null as { id: string; status: string } | null };
  }
}

export async function getSystemSettings(): Promise<SystemSettings> {
  await validateRole(['admin']);
  return getSettings();
}

export async function updateSystemSettings(changes: Partial<SystemSettings>): Promise<{ success: boolean; settings: SystemSettings; error?: string }> {
  const user = await validateRole(['admin']);
  const current = await getSettings();
  const parsed = settingsSchema.safeParse({ ...current, ...changes });
  if (!parsed.success) return { success: false, settings: current, error: parsed.error.issues[0].message };

  await db.insert(activityFeed).values({
    userId: user.id,
    actorId: user.id,
    type: 'admin_setting',
    targetId: 'global',
    content: 'Updated admin settings',
    metadata: parsed.data,
  });
  return { success: true, settings: parsed.data };
}

/** Blocks someone from using the app and unpublishes their events, or lets them back in when `reason` is null. */
export async function setUserBan(userId: string, reason: string | null): Promise<{ success: boolean; error?: string }> {
  const admin = await validateRole(['admin']);
  if (userId === admin.id) return { success: false, error: 'You cannot ban yourself' };

  return db.transaction(async (tx) => {
    const [user] = await tx.select({ role: users.role }).from(users).where(eq(users.id, userId));
    if (!user) return { success: false, error: 'User not found' };
    if (reason !== null && user.role === 'admin') return { success: false, error: 'Remove the admin role first' };

    await tx
      .update(users)
      .set({ status: reason === null ? 'active' : 'banned', banReason: reason?.trim().slice(0, 500) ?? null, updatedAt: new Date() })
      .where(eq(users.id, userId));
    if (reason !== null) {
      await tx
        .update(events)
        .set({ status: 'draft', updatedAt: new Date() })
        .where(and(eq(events.organizerId, userId), inArray(events.status, LIVE_STATUSES)));
    }
    return { success: true };
  });
}
