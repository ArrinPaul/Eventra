'use server';

import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { requireAuth, requireEventView, requirePermission } from '@/lib/auth-utils';
import { db } from '@/lib/db';
import { contentReports, events, posts, users } from '@/lib/db/schema';
import { notify } from '@/lib/notify';
import { enforceRateLimit } from '@/lib/rate-limit';

const schema = z.object({ kind: z.enum(['post', 'event', 'person']), targetId: z.string().min(1).max(64), text: z.string().trim().min(3).max(1000) });
export type ReportKind = z.infer<typeof schema>['kind'];

/** Tells the admins about a post, an event or a person. Reporting the same thing again changes nothing. */
export async function reportContent(kind: ReportKind, targetId: string, text: string): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();
  const input = schema.safeParse({ kind, targetId, text });
  if (!input.success) return { success: false, error: 'Say in a few words what is wrong.' };

  try {
    await enforceRateLimit({ userId: user.id, scope: 'report', limit: 10, windowMs: 60 * 60_000 });
    if (kind === 'event') await requireEventView(targetId);
    const [target] = kind === 'post' ? await db.select({ id: posts.id }).from(posts).where(eq(posts.id, targetId))
      : kind === 'event' ? await db.select({ id: events.id }).from(events).where(eq(events.id, targetId))
      : await db.select({ id: users.id }).from(users).where(eq(users.id, targetId));
    if (!target) return { success: false, error: 'It is already gone.' };

    const [added] = await db.insert(contentReports).values({ ...input.data, reporterId: user.id }).onConflictDoNothing().returning({ id: contentReports.id });
    if (added) {
      const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, 'admin'));
      await notify(admins.map(({ id }) => ({ userId: id, title: 'Something was reported', message: input.data.text.slice(0, 200), type: 'info', link: '/admin' })));
    }
    return { success: true };
  } catch (error) {
    console.error('reportContent Error:', error);
    return { success: false, error: 'Try again in a few minutes.' };
  }
}

/** Open reports, oldest first, with what was reported. */
export async function listContentReports() {
  await requirePermission('manage_platform');
  const rows = await db
    .select({ id: contentReports.id, kind: contentReports.kind, targetId: contentReports.targetId, text: contentReports.text, createdAt: contentReports.createdAt, reporter: users.name })
    .from(contentReports)
    .innerJoin(users, eq(users.id, contentReports.reporterId))
    .where(isNull(contentReports.closedAt))
    .orderBy(asc(contentReports.createdAt))
    .limit(100);

  const ids = (kind: string) => rows.filter((row) => row.kind === kind).map((row) => row.targetId);
  const [postRows, eventRows, people] = await Promise.all([
    ids('post').length ? db.select({ id: posts.id, label: posts.content, communityId: posts.communityId }).from(posts).where(inArray(posts.id, ids('post'))) : [],
    ids('event').length ? db.select({ id: events.id, label: events.title }).from(events).where(inArray(events.id, ids('event'))) : [],
    ids('person').length ? db.select({ id: users.id, label: users.name }).from(users).where(inArray(users.id, ids('person'))) : [],
  ]);
  const labels = new Map([...postRows, ...eventRows, ...people].map(({ id, label }) => [id, label]));
  const places = new Map(postRows.map(({ id, communityId }) => [id, communityId]));
  return rows.map((row) => ({
    ...row,
    /** Null when it was deleted in the meantime. */
    label: labels.has(row.targetId) ? labels.get(row.targetId) || 'No name' : null,
    href: row.kind === 'event' ? `/events/${row.targetId}` : row.kind === 'person' ? `/profile/${row.targetId}` : places.get(row.targetId) ? `/community/${places.get(row.targetId)}` : '/feed',
  }));
}

/** Closes every open report about the same thing. */
export async function closeContentReport(id: string): Promise<void> {
  const admin = await requirePermission('manage_platform');
  const [report] = await db.select().from(contentReports).where(eq(contentReports.id, id));
  if (!report) return;
  await db
    .update(contentReports)
    .set({ closedAt: new Date(), closedBy: admin.id })
    .where(and(eq(contentReports.kind, report.kind), eq(contentReports.targetId, report.targetId), isNull(contentReports.closedAt)));
}
