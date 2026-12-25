import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { RegisterForm } from '@/features/auth/auth-forms';
import { AuthPage, ListTicket } from '@/features/auth/auth-page';
import { getViewer } from '@/lib/auth';
import { googleEnabled } from '@/lib/better-auth';
import { safeNext } from '@/lib/safe-next';

export const metadata: Metadata = { title: 'Sign up' };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ redirect_url?: string }> }) {
  const next = safeNext((await searchParams).redirect_url);
  if ((await getViewer()).userId) redirect(next);
  return <AuthPage ticket={<ListTicket />} poster="Get on the list" yellow title="Sign up" text="Free for guests and organizers."><RegisterForm next={next} google={googleEnabled} /></AuthPage>;
}
