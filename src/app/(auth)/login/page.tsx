import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/features/auth/auth-forms';
import { AuthPage, DoorsTicket } from '@/features/auth/auth-page';
import { getViewer } from '@/lib/auth';
import { googleEnabled } from '@/lib/better-auth';
import { safeNext } from '@/lib/safe-next';

export const metadata: Metadata = { title: 'Log in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { redirect_url, error } = await searchParams;
  const next = safeNext(redirect_url);
  if ((await getViewer()).userId) redirect(next);

  // An old confirmation link comes back as /onboarding?error=..., and the middleware sends it here.
  const expired = /[?&]error=/.test(next);
  const notice = expired ? 'This link no longer works. Log in, and we will send you a new one.'
    : error === 'account_not_linked' ? 'This email already has an account that was never confirmed. Choose a new password to take it over, then Google works too.'
    : error ? 'Signing in did not work. Please try again.' : undefined;

  return <AuthPage ticket={<DoorsTicket />} poster="Doors are open" title="Log in" text="Your tickets are where you left them."><LoginForm next={expired ? '/onboarding' : next} google={googleEnabled} notice={notice} /></AuthPage>;
}
