'use server';

import { db } from '@/lib/db';
import { activityFeed, users } from '@/lib/db/schema';
import { and, desc, eq, sql } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { requireEventView, validateEventOwnership, requireAuth, requirePermission } from '@/lib/auth-utils';

export type DiscussionMessage = {
  id: string;
  eventId: string;
  author: { id: string; name: string | null; image: string | null };
  content: string;
  isQuestion: boolean;
  isAnswered: boolean;
  likes: number;
  likedByMe: boolean;
  createdAt: Date;
};

export async function getEventDiscussion(eventId: string): Promise<DiscussionMessage[]> {
  try {
    await requireEventView(eventId);
    const { userId } = await auth();
    const rows = await db
      .select({ row: activityFeed, author: { id: users.id, name: users.name, image: users.image } })
      .from(activityFeed)
      .innerJoin(users, eq(users.id, activityFeed.userId))
      .where(and(eq(activityFeed.type, 'event_discussion'), eq(activityFeed.targetId, eventId)))
      .orderBy(desc(activityFeed.createdAt))
      .limit(200);

    return rows.map(({ row, author }) => {
      const meta = (row.metadata ?? {}) as { isQuestion?: boolean; isAnswered?: boolean; likedBy?: string[] };
      return {
        id: row.id,
        eventId: row.targetId || eventId,
        author,
        content: row.content || '',
        isQuestion: !!meta.isQuestion,
        isAnswered: !!meta.isAnswered,
        likes: meta.likedBy?.length ?? 0,
        likedByMe: !!userId && !!meta.likedBy?.includes(userId),
        createdAt: row.createdAt,
      };
    });
  } catch (error) {
    console.error('getEventDiscussion Error:', error);
    return [];
  }
}

export async function createDiscussionMessage(input: { eventId: string; content: string; isQuestion: boolean }) {
  const user = await requireAuth();

  try {
    await requireEventView(input.eventId);
    const [row] = await db
      .insert(activityFeed)
      .values({
        userId: user.id,
        actorId: user.id,
        type: 'event_discussion',
        targetId: input.eventId,
        content: input.content,
        metadata: { isQuestion: input.isQuestion, isAnswered: false, likedBy: [] },
      })
      .returning();

    return { success: true, id: row.id };
  } catch (error) {
    console.error('createDiscussionMessage Error:', error);
    return { success: false, id: null as string | null };
  }
}

export async function likeDiscussionMessage(id: string) {
  const user = await requireAuth();

  try {
    const row = await db.query.activityFeed.findFirst({ where: eq(activityFeed.id, id) });
    if (!row || row.type !== 'event_discussion' || !row.targetId) return { success: false };
    await requireEventView(row.targetId);

    // One vote per person, checked in the same statement that adds it.
    const votes = sql`coalesce(${activityFeed.metadata}->'likedBy', '[]')`;
    const mine = sql`${JSON.stringify([user.id])}::jsonb`;
    await db
      .update(activityFeed)
      .set({ metadata: sql`jsonb_set(coalesce(${activityFeed.metadata}, '{}'), '{likedBy}', ${votes} || ${mine})` })
      .where(and(eq(activityFeed.id, id), sql`not ${votes} @> ${mine}`));

    return { success: true };
  } catch (error) {
    console.error('likeDiscussionMessage Error:', error);
    return { success: false };
  }
}

export async function markDiscussionMessageAnswered(id: string) {
  await requirePermission('run_events');

  try {
    const row = await db.query.activityFeed.findFirst({ where: eq(activityFeed.id, id) });
    if (!row || row.type !== 'event_discussion') return { success: false };
    if (row.targetId) await validateEventOwnership(row.targetId);

    const current = (row.metadata ?? {}) as Record<string, unknown>;
    await db
      .update(activityFeed)
      .set({ metadata: { ...current, isAnswered: true } })
      .where(eq(activityFeed.id, id));

    return { success: true };
  } catch (error) {
    console.error('markDiscussionMessageAnswered Error:', error);
    return { success: false };
  }
}

export type EventPoll = {
  id: string;
  eventId: string;
  question: string;
  options: { label: string; votes: number }[];
  /** The viewer's own answer. Who else voted for what stays on the server. */
  myVote: number | null;
  isActive: boolean;
  createdAt: Date;
};

export async function getEventPolls(eventId: string): Promise<EventPoll[]> {
  try {
    await requireEventView(eventId);
    const { userId } = await auth();
    const rows = await db
      .select()
      .from(activityFeed)
      .where(and(eq(activityFeed.type, 'event_poll'), eq(activityFeed.targetId, eventId)))
      .orderBy(desc(activityFeed.createdAt));

    return rows.map((row) => {
      const meta = (row.metadata ?? {}) as {
        options?: string[];
        votes?: Record<string, number>;
        isActive?: boolean;
      };
      return {
        id: row.id,
        eventId: row.targetId || eventId,
        question: row.content || '',
        options: (meta.options ?? []).map((label, i) => ({ label, votes: Object.values(meta.votes ?? {}).filter((vote) => vote === i).length })),
        myVote: (userId ? meta.votes?.[userId] : null) ?? null,
        isActive: meta.isActive ?? true,
        createdAt: row.createdAt,
      };
    });
  } catch (error) {
    console.error('getEventPolls Error:', error);
    return [];
  }
}

export async function createEventPoll(input: { eventId: string; question: string; options: string[] }) {
  const user = await requirePermission('run_events');
  await validateEventOwnership(input.eventId);

  const question = String(input.question).trim().slice(0, 300);
  const options = input.options.map((option) => String(option).trim().slice(0, 100)).filter(Boolean).slice(0, 10);
  if (!question || options.length < 2) return { success: false, id: null as string | null };

  try {
    const [row] = await db
      .insert(activityFeed)
      .values({
        userId: user.id,
        actorId: user.id,
        type: 'event_poll',
        targetId: input.eventId,
        content: question,
        metadata: { options, votes: {}, isActive: true },
      })
      .returning();

    return { success: true, id: row.id };
  } catch (error) {
    console.error('createEventPoll Error:', error);
    return { success: false, id: null as string | null };
  }
}

export async function toggleEventPoll(id: string) {
  await requirePermission('run_events');

  try {
    const row = await db.query.activityFeed.findFirst({ where: eq(activityFeed.id, id) });
    if (!row || row.type !== 'event_poll') return { success: false };
    if (row.targetId) await validateEventOwnership(row.targetId);

    const current = (row.metadata ?? {}) as Record<string, unknown>;
    const isActive = Boolean(current.isActive ?? true);

    await db
      .update(activityFeed)
      .set({ metadata: { ...current, isActive: !isActive } })
      .where(eq(activityFeed.id, id));

    return { success: true };
  } catch (error) {
    console.error('toggleEventPoll Error:', error);
    return { success: false };
  }
}

export async function deleteEventPoll(id: string) {
  await requirePermission('run_events');

  try {
    const row = await db.query.activityFeed.findFirst({ where: eq(activityFeed.id, id) });
    if (!row || row.type !== 'event_poll') return { success: false };
    if (row.targetId) await validateEventOwnership(row.targetId);

    await db.delete(activityFeed).where(eq(activityFeed.id, id));
    return { success: true };
  } catch (error) {
    console.error('deleteEventPoll Error:', error);
    return { success: false };
  }
}

export async function voteEventPoll(input: { id: string; optionIndex: number }) {
  const user = await requireAuth();

  try {
    const row = await db.query.activityFeed.findFirst({ where: eq(activityFeed.id, input.id) });
    if (!row || row.type !== 'event_poll' || !row.targetId) return { success: false };
    await requireEventView(row.targetId);

    const current = (row.metadata ?? {}) as {
      options?: string[];
      votes?: Record<string, number>;
      isActive?: boolean;
    };

    if (!current.isActive) return { success: false };

    if (!current.options?.[input.optionIndex]) return { success: false };

    // Written in one step, so two people voting at once do not erase each other.
    await db
      .update(activityFeed)
      .set({
        metadata: sql`jsonb_set(${activityFeed.metadata}, '{votes}', coalesce(${activityFeed.metadata}->'votes', '{}') || jsonb_build_object(${user.id}::text, ${input.optionIndex}::int))`,
      })
      .where(eq(activityFeed.id, input.id));

    return { success: true };
  } catch (error) {
    console.error('voteEventPoll Error:', error);
    return { success: false };
  }
}

export type EventReactionStat = {
  emoji: string;
  count: number;
  me: boolean;
};

export async function getEventReactions(eventId: string): Promise<EventReactionStat[]> {
  const { userId } = await auth();

  try {
    await requireEventView(eventId);
    const rows = await db
      .select()
      .from(activityFeed)
      .where(and(eq(activityFeed.type, 'event_reaction'), eq(activityFeed.targetId, eventId)));

    const counts = new Map<string, number>();
    const mine = new Set<string>();

    for (const row of rows) {
      const meta = (row.metadata ?? {}) as { emoji?: string };
      const emoji = meta.emoji;
      if (!emoji) continue;
      counts.set(emoji, Number(counts.get(emoji) || 0) + 1);
      if (row.userId === userId) mine.add(emoji);
    }

    return Array.from(counts.entries()).map(([emoji, count]) => ({
      emoji,
      count,
      me: mine.has(emoji),
    }));
  } catch (error) {
    console.error('getEventReactions Error:', error);
    return [];
  }
}

export async function addEventReaction(input: { eventId: string; emoji: string }) {
  const user = await requireAuth();

  try {
    await requireEventView(input.eventId);
    const rows = await db
      .select()
      .from(activityFeed)
      .where(
        and(
          eq(activityFeed.type, 'event_reaction'),
          eq(activityFeed.targetId, input.eventId),
          eq(activityFeed.userId, user.id)
        )
      );

    const existing = rows.find((row) => ((row.metadata ?? {}) as { emoji?: string }).emoji === input.emoji);

    if (existing) {
      await db.delete(activityFeed).where(eq(activityFeed.id, existing.id));
      return { success: true, reacted: false };
    }

    await db.insert(activityFeed).values({
      userId: user.id,
      actorId: user.id,
      type: 'event_reaction',
      targetId: input.eventId,
      content: 'Reacted to event',
      metadata: { emoji: input.emoji },
    });

    return { success: true, reacted: true };
  } catch (error) {
    console.error('addEventReaction Error:', error);
    return { success: false, reacted: false };
  }
}
