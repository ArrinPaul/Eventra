import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/brand/logo';
import { OnboardingWizard } from '@/features/auth/onboarding-wizard';
import { hasAgreed } from '@/lib/auth';
import { authServer } from '@/lib/better-auth';

export const metadata: Metadata = { title: 'Your profile' };

export default async function OnboardingPage() {
  const session = await authServer.api.getSession({ headers: await headers(), query: { disableRefresh: true } });
  if (!session) redirect('/login');
  if (!(await hasAgreed(session.user.id))) redirect('/agree');
  if (session.user.onboardingCompleted) redirect('/home');

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 md:py-16">
      <Logo showText />
      <OnboardingWizard name={session.user.name} />
    </main>
  );
}
