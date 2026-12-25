import type { Metadata } from 'next';
import { ForgotForm, ResetForm } from '@/features/auth/auth-forms';
import { AuthPage, DoorsTicket } from '@/features/auth/auth-page';

// The address holds a secret, so it must not be passed on to other sites.
export const metadata: Metadata = { title: 'Choose a password', referrer: 'no-referrer' };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token, error } = await searchParams;
  const works = token && !error;
  return (
    <AuthPage ticket={<DoorsTicket />} poster="Doors are open" title="New password" text={works ? 'Choose one you do not use anywhere else.' : 'This link no longer works. Ask for a new one.'}>
      {works ? <ResetForm token={token} /> : <ForgotForm />}
    </AuthPage>
  );
}
