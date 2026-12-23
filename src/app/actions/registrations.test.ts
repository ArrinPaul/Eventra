import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getTableName, type Table } from 'drizzle-orm';

const h = vi.hoisted(() => ({ steps: [] as string[], selects: [] as unknown[][], event: {} as Record<string, unknown> }));

vi.mock('@/lib/db', () => {
  const query = (resolve: () => unknown): any =>
    new Proxy(() => {}, {
      get: (_t, key) => (key === 'then' ? (ok: any, no: any) => Promise.resolve().then(resolve).then(ok, no) : () => query(resolve)),
    });
  const db: any = {
    query: { events: { findFirst: async () => h.event } },
    select: () => query(() => { h.steps.push('select'); return h.selects.shift() ?? []; }),
    insert: (t: Table) => ({ values: () => { h.steps.push(`insert ${getTableName(t)}`); return query(() => []); } }),
    update: (t: Table) => ({ set: () => { h.steps.push(`update ${getTableName(t)}`); return query(() => [{ capacity: 100, registeredCount: 1 }]); } }),
  };
  db.transaction = async (fn: any) => fn(db);
  return { db };
});
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@clerk/nextjs/server', () => ({ auth: async () => ({ userId: 'u1' }) }));
vi.mock('@/lib/auth-utils', () => ({ validateRole: async () => ({ id: 'u1', role: 'attendee' }), validateEventOwnership: vi.fn(), canViewEvent: async () => true }));
vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: vi.fn() }));
vi.mock('@/lib/activity-log', () => ({ logActivity: vi.fn() }));
vi.mock('@/lib/gamification/awards', () => ({ awardXP: vi.fn(), rewardReferral: vi.fn() }));
vi.mock('@/core/services/email', () => ({ sendEmail: vi.fn(), constructConfirmationEmail: vi.fn() }));

import { registerForEvent } from './registrations';

beforeEach(() => {
  h.steps = [];
  h.selects = [];
  h.event = { id: 'e1', title: 'Event', status: 'published', capacity: 100, registeredCount: 0, endDate: new Date(Date.now() + 86_400_000) };
});

describe('registerForEvent', () => {
  it('locks the event row before the final duplicate check and the ticket insert', async () => {
    expect(await registerForEvent('e1')).toMatchObject({ success: true });
    expect(h.steps.slice(0, 4)).toEqual(['select', 'update events', 'select', 'insert tickets']);
  });

  it('issues no ticket when a concurrent request registered first', async () => {
    h.selects = [[], [{ id: 'other-ticket' }]]; // clear before the lock, taken after it
    expect(await registerForEvent('e1')).toMatchObject({ success: false, error: 'Already registered' });
    expect(h.steps).not.toContain('insert tickets');
  });
});
