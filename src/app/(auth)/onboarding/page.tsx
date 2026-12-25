import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth, currentUser } from '@clerk/nextjs/server';
import { Logo } from '@/components/brand/logo';
import { OnboardingWizard } from '@/features/auth/onboarding-wizard';

export const metadata: Metadata = { title: 'Your profile' };

export default async function OnboardingPage() {
  const { userId } = await auth();
  if (!userId) redirect('/login');
  const clerkUser = await currentUser();
  if (clerkUser?.publicMetadata?.onboardingCompleted) redirect('/home');

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 md:py-16">
      <Logo showText />
      <OnboardingWizard name={clerkUser?.fullName ?? ''} />
    </main>
  );
}
