import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';

const h = vi.hoisted(() => ({ mails: [] as { to: string; html: string }[], cookie: '' }));

vi.mock('@/lib/db', async () => (await import('@/test/db')).createTestDb());
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers(h.cookie ? { cookie: h.cookie } : {}),
  cookies: async () => ({ set: () => {} }),
}));
vi.mock('@/core/services/email', () => ({
  constructAuthEmail: (_kind: string, url: string) => ({ subject: '', html: url }),
  sendEmail: async (mail: { to: string; html: string }) => { h.mails.push(mail); return { success: true }; },
}));

import * as dbModule from '@/lib/db';
import { authAccounts, authSessions, users } from '@/lib/db/schema';
import { deleteMyAccount } from '@/app/actions/account';
import { auth } from './auth';
import { requireAuth, requirePermission } from './auth-utils';
import { authServer } from './better-auth';
import { eventRights } from './permissions';
import { safeNext } from './safe-next';

const { db } = dbModule as unknown as Awaited<ReturnType<typeof import('@/test/db').createTestDb>>;
const PASSWORD = 'a long enough one';
// Hashing a password is slow on purpose.
vi.setConfig({ testTimeout: 60_000 });
let n = 0;
const newEmail = () => `person${++n}@example.com`;

/** Calls the real routes, the way a browser does. */
async function call(path: string, body?: object) {
  const response = await authServer.handler(new Request(`http://localhost:9002/api/auth${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', origin: 'http://localhost:9002' },
    body: body && JSON.stringify(body),
  }));
  const cookie = response.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  return { status: response.status, cookie, text: await response.text() };
}
const lastLink = async () => {
  await vi.waitFor(() => expect(h.mails.length).toBeGreaterThan(0));
  return new URL(h.mails.at(-1)!.html);
};
const signUp = (email: string, extra = {}) => call('/sign-up/email', { name: 'Pat', email, password: PASSWORD, ...extra });
const signIn = (email: string, password = PASSWORD) => call('/sign-in/email', { email, password });
const confirm = async () => { const link = await lastLink(); return call(link.pathname.replace('/api/auth', '') + link.search); };
async function member() {
  const email = newEmail();
  await signUp(email);
  await confirm();
  const [user] = await db.select().from(users).where(eq(users.email, email));
  const { cookie } = await signIn(email);
  h.cookie = cookie;
  return { email, id: user.id, cookie };
}

beforeEach(() => { h.mails = []; h.cookie = ''; });

describe('accounts', () => {
  it('needs a confirmed email, and nobody can pick their own role', async () => {
    const email = newEmail();
    await signUp(email);
    expect((await signIn(email)).status).toBe(403);
    await confirm();
    expect((await signIn(email)).status).toBe(200);

    const sneaky = newEmail();
    await signUp(sneaky, { role: 'admin', onboardingCompleted: true });
    const [row] = await db.select().from(users).where(eq(users.email, sneaky));
    expect(row?.role ?? 'attendee').toBe('attendee');
  });

  it('gives the same answer for an address that already has an account', async () => {
    const { email } = await member();
    expect((await signUp(email)).status).toBe((await signUp(newEmail())).status);
  });

  it('stores passwords as hashes', async () => {
    const { id } = await member();
    const [account] = await db.select().from(authAccounts).where(eq(authAccounts.userId, id));
    expect(account.password).toBeTruthy();
    expect(account.password).not.toContain(PASSWORD);
  });

  it('a reset gives the address back to its owner and signs everyone else out', async () => {
    const email = newEmail();
    await signUp(email); // A stranger registers someone else's address.
    h.mails = [];
    await call('/request-password-reset', { email, redirectTo: '/reset-password' });
    const token = (await lastLink()).pathname.split('/').at(-1);
    expect((await call('/reset-password', { newPassword: 'the real owner now', token })).status).toBe(200);
    expect((await signIn(email)).status).toBe(401);
    expect((await signIn(email, 'the real owner now')).status).toBe(200);

    const other = await member();
    h.mails = [];
    await call('/request-password-reset', { email: other.email, redirectTo: '/reset-password' });
    await call('/reset-password', { newPassword: 'another password', token: (await lastLink()).pathname.split('/').at(-1) });
    expect(await auth()).toEqual({ userId: null });
  });

  it('stops guessing after ten tries, even with the right password', async () => {
    const { email } = await member(); // Signed in once already.
    for (let i = 0; i < 9; i++) expect((await signIn(email, 'wrong password')).status).toBe(401);
    expect((await signIn(email)).status).toBe(429);
    const other = await member(); // Someone else on the same network is not affected.
    expect(other.cookie).not.toBe('');
  });

  it('does not offer the routes we replaced', async () => {
    const { cookie } = await member();
    for (const path of ['/update-user', '/delete-user', '/change-email']) {
      const response = await authServer.handler(new Request(`http://localhost:9002/api/auth${path}`, {
        method: 'POST', headers: { cookie, 'content-type': 'application/json', origin: 'http://localhost:9002' }, body: JSON.stringify({ role: 'admin', name: 'x' }),
      }));
      expect(response.status).toBe(404);
    }
  });
});

describe('roles', () => {
  it('a new role or a ban counts from the next request', async () => {
    const { id } = await member();
    await expect(requirePermission('run_events')).rejects.toThrow('Unauthorized');
    await db.update(users).set({ role: 'organizer' }).where(eq(users.id, id));
    expect((await requirePermission('run_events')).id).toBe(id);
    await expect(requirePermission('manage_platform')).rejects.toThrow('Unauthorized');
    await db.update(users).set({ status: 'banned' }).where(eq(users.id, id));
    await expect(requireAuth()).rejects.toThrow('Unauthorized');
  });

  it('a made-up cookie is nobody', async () => {
    h.cookie = 'better-auth.session_token=made-up.signature';
    expect(await auth()).toEqual({ userId: null });
  });

  it('deleting an account ends every session, but the last admin stays', async () => {
    const { id } = await member();
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, id));
    expect((await deleteMyAccount()).success).toBe(false);
    await db.update(users).set({ role: 'attendee' }).where(eq(users.id, id));
    expect(await deleteMyAccount()).toEqual({ success: true });
    expect(await db.select().from(authSessions).where(eq(authSessions.userId, id))).toEqual([]);
    expect(await auth()).toEqual({ userId: null });
  });

  it('gives each person in an event only their own rights', () => {
    const event = { organizerId: 'owner', coOrganizerIds: ['co'] };
    const rights = (id: string, role = 'attendee', staff?: { role: string; permissions: unknown }) => [...eventRights({ id, role }, event, staff)].sort();
    const all = ['manage', 'manage_content', 'own', 'scan_tickets', 'team'];
    expect(rights('owner')).toEqual(all);
    expect(rights('co')).toEqual(all);
    expect(rights('x', 'admin')).toEqual(all);
    expect(rights('x', 'organizer')).toEqual([]); // Another event's organizer.
    expect(rights('x', 'attendee', { role: 'admin', permissions: null })).toEqual(all.filter((r) => r !== 'own'));
    expect(rights('x', 'attendee', { role: 'volunteer', permissions: ['scan_tickets', 'own', 'manage'] })).toEqual(['scan_tickets', 'team']);
  });
});

it('only sends people to our own pages after signing in', () => {
  expect(safeNext('/events/1?tab=map')).toBe('/events/1?tab=map');
  for (const bad of ['//evil.com', '/\\evil.com', '/\t/evil.com', 'https://evil.com', 'javascript:alert(1)', undefined, ['/x']]) expect(safeNext(bad)).toBe('/home');
});
