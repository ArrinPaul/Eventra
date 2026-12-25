import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock('@/lib/db', async () => (await import('@/test/db')).createTestDb());
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/better-auth', () => ({ authServer: { api: { getSession: async () => (session.userId ? { user: { id: session.userId } } : null) } } }));

import * as dbModule from '@/lib/db';
import { events, stageMessages, stagePresence, tickets, users } from '@/lib/db/schema';
import type { StageMessage } from '@/lib/stage';
import { syncStage } from './stage';

const { db, client } = dbModule as unknown as Awaited<ReturnType<typeof import('@/test/db').createTestDb>>;
let eventId = '';

const sync = async (userId: string, after: number | null, outgoing: StageMessage[] = []) => {
  session.userId = userId;
  const result = await syncStage(eventId, after, outgoing);
  // Age the rows past the half second that readers wait.
  await client.exec(`update stage_messages set created_at = created_at - interval '1 second'`);
  return result;
};

beforeAll(async () => {
  await db.insert(users).values(['host', 'ana', 'ben', 'stranger'].map((id) => ({ id, name: id, email: `${id}@x.test` })));
  const [event] = await db
    .insert(events)
    .values({ slug: 's', title: 't', description: 'd', category: 'c', location: {}, capacity: 10, organizerId: 'host', startDate: new Date(), endDate: new Date(), status: 'published' })
    .returning();
  eventId = event.id;
  await db.insert(tickets).values(['ana', 'ben'].map((userId) => ({ eventId, userId, ticketNumber: userId, price: '0', status: 'confirmed' })));
}, 60_000);

beforeEach(async () => {
  await db.delete(stageMessages);
  await db.delete(stagePresence);
});

describe('syncStage', () => {
  it('refuses people without a ticket', async () => {
    await expect(sync('stranger', null)).rejects.toThrow('You need a ticket');
  });

  it('delivers chat once, with the real sender, and replays it to late arrivals', async () => {
    const start = await sync('ben', null);
    await sync('ana', null, [{ type: 'chat', text: 'hi', name: 'host', fromHost: true } as StageMessage]);

    const next = await sync('ben', start.cursor);
    expect(next.messages).toMatchObject([{ type: 'chat', text: 'hi', from: 'ana', name: 'ana', fromHost: false }]);
    expect(next.onlineCount).toBe(2);
    expect((await sync('ben', next.cursor)).messages).toEqual([]);
    expect((await sync('host', null)).messages).toHaveLength(1);
  });

  it('lets only the host start the stage', async () => {
    const refused = await sync('ana', null, [{ type: 'stage_active', hasVideo: true, hasAudio: true }]);
    expect(refused.error).toBe('Only the host can do that.');
    expect((await sync('ben', null)).messages).toEqual([]);

    await sync('host', null, [{ type: 'stage_active', hasVideo: true, hasAudio: true }]);
    expect((await sync('ben', null)).messages).toMatchObject([{ type: 'stage_active', from: 'host' }]);
  });

  it('does not show a host who has left as live', async () => {
    await sync('host', null, [{ type: 'stage_active', hasVideo: true, hasAudio: true }]);
    await client.exec(`update stage_presence set last_seen = now() - interval '1 minute'`);
    expect((await sync('ben', null)).messages).toEqual([]);
  });

  it('sends video signals only to the right person, and never between attendees', async () => {
    const [ben, host] = [await sync('ben', null), await sync('host', null)];
    await sync('ana', null, [{ type: 'offer', to: 'host', sdp: 'a' }, { type: 'offer', to: 'ben', sdp: 'b' }]);
    expect((await sync('host', host.cursor)).messages).toMatchObject([{ type: 'offer', sdp: 'a', from: 'ana' }]);

    await sync('host', null, [{ type: 'answer', to: 'ben', sdp: 'c' }]);
    expect((await sync('ben', ben.cursor)).messages).toMatchObject([{ type: 'answer', sdp: 'c', from: 'host' }]);
  });

  it('rejects malformed messages', async () => {
    expect((await sync('ana', null, [{ type: 'chat', text: 'x'.repeat(501) }])).error).toBe('That message could not be sent.');
  });
});
