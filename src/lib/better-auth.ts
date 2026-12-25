import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { eq } from 'drizzle-orm';
import { constructAuthEmail, sendEmail } from '@/core/services/email';
import { runLater } from '@/lib/background';
import { db } from '@/lib/db';
import { authAccounts, authRateLimits, authSessions, authVerifications, users } from '@/lib/db/schema';
import { enforceRateLimit } from '@/lib/rate-limit';

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, VERCEL_ENV, VERCEL_BRANCH_URL, VERCEL_URL } = process.env;
export const googleEnabled = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);

// Preview deployments have their own address.
const preview = VERCEL_ENV === 'preview' ? VERCEL_BRANCH_URL || VERCEL_URL : undefined;
const baseURL = preview ? `https://${preview}` : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:9002';

/** Tries per email address in 15 minutes. The key is the address, because a whole hall can share one network. */
const TRIES: Record<string, number> = { '/sign-in/email': 10, '/sign-up/email': 5, '/request-password-reset': 5, '/send-verification-email': 5 };

async function send(kind: 'confirm' | 'reset', to: string, url: string) {
  if (process.env.NODE_ENV === 'development') console.log(`[auth] ${kind} link for ${to}: ${url}`);
  const result = await sendEmail({ to, ...constructAuthEmail(kind, url) });
  if (!result.success) console.error(`[auth] The ${kind} email was not sent`);
}

/**
 * Accounts and sessions, in our own database. This only knows who someone is.
 * Roles and bans are checked in auth.ts and auth-utils.ts.
 */
export const authServer = betterAuth({
  appName: 'Eventra',
  baseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: preview && VERCEL_URL ? [`https://${VERCEL_URL}`] : [],
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user: users, session: authSessions, account: authAccounts, verification: authVerifications, rateLimit: authRateLimits },
  }),
  user: {
    // input: false means nobody can set these for themselves when signing up.
    additionalFields: {
      role: { type: 'string', input: false, defaultValue: 'attendee' },
      onboardingCompleted: { type: 'boolean', input: false, defaultValue: false },
    },
  },
  // Name and picture are changed in users.ts, and accounts are deleted in account.ts.
  disabledPaths: ['/update-user', '/delete-user', '/change-email'],
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  account: { encryptOAuthTokens: true },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => send('reset', user.email, url),
    // Whoever opened the reset link owns the address. This also gives an address back to its
    // owner after a stranger registered it first.
    onPasswordReset: async ({ user }) => {
      await db.update(users).set({ emailVerified: true }).where(eq(users.id, user.id));
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => send('confirm', user.email, url),
  },
  socialProviders: googleEnabled
    ? { google: { clientId: GOOGLE_CLIENT_ID!, clientSecret: GOOGLE_CLIENT_SECRET!, prompt: 'select_account' } }
    : {},
  rateLimit: {
    enabled: process.env.NODE_ENV === 'production',
    storage: 'database',
    window: 60,
    max: 300,
    // Per network. The library's own limit of 3 tries in 10 seconds would lock out a hall on one Wi-Fi.
    customRules: {
      '/sign-in/*': { window: 60, max: 100 },
      '/sign-up/*': { window: 60, max: 60 },
      '/request-password-reset': { window: 60, max: 20 },
      '/send-verification-email': { window: 60, max: 20 },
      '/get-session': false,
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const limit = TRIES[ctx.path];
      const email = ctx.body?.email;
      if (!limit || typeof email !== 'string') return;
      try {
        await enforceRateLimit({ userId: `email:${email.trim().toLowerCase()}`, scope: `auth:${ctx.path}`, limit, windowMs: 15 * 60_000 });
      } catch {
        throw new APIError('TOO_MANY_REQUESTS', { message: 'Too many tries. Please wait 15 minutes.' });
      }
    }),
  },
  onAPIError: { errorURL: '/login' },
  advanced: {
    database: { generateId: () => crypto.randomUUID() },
    // Answers right away, so the waiting time does not show whether an address has an account.
    backgroundTasks: { handler: (work) => runLater(() => work) },
  },
  plugins: [nextCookies()],
});
