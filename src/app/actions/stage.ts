'use server';

import { and, count, desc, eq, gt, inArray, isNull, lte, max, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { stageMessages, stagePresence, users } from '@/lib/db/schema';
import { getStageRole, requireAuth } from '@/lib/auth-utils';
import { guardExpensiveAction } from '@/lib/rate-limit-guard';
import { MAX_STAGE_BATCH, stageMessageSchema, type IncomingStageMessage, type StageMessage } from '@/lib/stage';
import { reason } from '@/lib/reason';

const HOST_ONLY = ['stage_active', 'stage_ended', 'answer'];
const isPresent = gt(stagePresence.lastSeen, sql`now() - interval '15 seconds'`);

/**
 * Sends this browser's stage messages and returns what others sent since `after`.
 * Pass null the first time to get recent chat and the current state of the stage.
 */
export async function syncStage(eventId: string, after: number | null, outgoing: StageMessage[] = []) {
  const user = await requireAuth();
  const role = await getStageRole(user.id, eventId);
  if (!role) throw reason('Unauthorized: You need a ticket for this event');
  const isHost = role === 'host';
  z.number().int().nullable().parse(after);

  const error = outgoing.length > 0 ? await saveMessages(eventId, user.id, isHost, outgoing) : undefined;

  await db
    .insert(stagePresence)
    .values({ eventId, userId: user.id })
    .onConflictDoUpdate({ target: [stagePresence.eventId, stagePresence.userId], set: { lastSeen: sql`now()` } });

  const [online] = await db
    .select({ count: count() })
    .from(stagePresence)
    .where(and(eq(stagePresence.eventId, eventId), isPresent));

  const { messages, cursor } =
    after === null ? await readCurrentState(eventId, user.id) : await readNew(eventId, user.id, isHost, after);

  return { messages, cursor, onlineCount: online.count, error };
}

async function saveMessages(eventId: string, senderId: string, isHost: boolean, outgoing: StageMessage[]) {
  const parsed = z.array(stageMessageSchema).max(MAX_STAGE_BATCH).safeParse(outgoing);
  if (!parsed.success) return 'That message could not be sent.';
  if (!isHost && parsed.data.some((m) => HOST_ONLY.includes(m.type))) return 'Only the host can do that.';

  const guard = await guardExpensiveAction('stage', { limit: 120 });
  if (!guard.ok) return guard.error;

  await db.insert(stageMessages).values(
    parsed.data.map((payload) => ({
      eventId,
      senderId,
      isHost,
      type: payload.type,
      recipientId: 'to' in payload ? payload.to : null,
      payload,
    }))
  );
}

// Ids are handed out before a row is saved, so a slower insert can appear behind a newer id.
// Waiting half a second before reading a row keeps the cursor from skipping it.
const isSettled = lte(stageMessages.createdAt, sql`now() - interval '500 milliseconds'`);

const selectMessages = () =>
  db
    .select({
      id: stageMessages.id,
      from: stageMessages.senderId,
      fromHost: stageMessages.isHost,
      at: stageMessages.createdAt,
      payload: stageMessages.payload,
      name: users.name,
      image: users.image,
    })
    .from(stageMessages)
    .innerJoin(users, eq(users.id, stageMessages.senderId));

type Row = Awaited<ReturnType<typeof selectMessages>>[number];
const toMessage = ({ payload, name, ...row }: Row): IncomingStageMessage => ({ ...payload, ...row, name: name || 'Attendee' });

async function readNew(eventId: string, userId: string, isHost: boolean, after: number) {
  const rows = await selectMessages()
    .where(
      and(
        eq(stageMessages.eventId, eventId),
        gt(stageMessages.id, after),
        isSettled,
        ne(stageMessages.senderId, userId),
        or(
          isNull(stageMessages.recipientId),
          // The audience only gets video signals from a host, so nobody else can put a picture on their screen.
          and(eq(stageMessages.recipientId, userId), isHost ? undefined : eq(stageMessages.isHost, true))
        )
      )
    )
    .orderBy(stageMessages.id)
    .limit(200);

  return { messages: rows.map(toMessage), cursor: rows.at(-1)?.id ?? after };
}

async function readCurrentState(eventId: string, userId: string) {
  const [latest] = await db
    .select({ id: max(stageMessages.id) })
    .from(stageMessages)
    .where(and(eq(stageMessages.eventId, eventId), isSettled));
  const cursor = latest.id ?? 0;
  const upToCursor = and(eq(stageMessages.eventId, eventId), lte(stageMessages.id, cursor));

  const chat = await selectMessages()
    .where(and(upToCursor, eq(stageMessages.type, 'chat')))
    .orderBy(desc(stageMessages.id))
    .limit(50);

  // Only for people still here, so a host who closed the tab does not look live.
  const states = await selectMessages()
    .innerJoin(stagePresence, and(eq(stagePresence.eventId, eventId), eq(stagePresence.userId, stageMessages.senderId), isPresent))
    .where(and(upToCursor, ne(stageMessages.senderId, userId), inArray(stageMessages.type, ['stage_active', 'stage_ended', 'hand_raise'])))
    .orderBy(desc(stageMessages.id))
    .limit(200);

  const latestStates = new Map<string, Row>();
  for (const row of states) {
    const key = `${row.from}:${row.payload.type === 'hand_raise'}`;
    if (!latestStates.has(key)) latestStates.set(key, row);
  }

  return { messages: [...chat.reverse(), ...latestStates.values()].map(toMessage), cursor };
}
