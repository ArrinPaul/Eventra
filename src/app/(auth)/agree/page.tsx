import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/brand/logo';
import { SignOutButton } from '@/components/shared/sign-out-button';
import { AgreeForm } from '@/features/legal/agree-form';
import { authServer } from '@/lib/better-auth';
import { hasAgreed } from '@/lib/auth';

export const metadata: Metadata = { title: 'Terms and privacy' };

/** Everyone passes here once, and again when the terms change: after sign-up by email or Google, and for accounts from before. */
export default async function AgreePage() {
  const session = await authServer.api.getSession({ headers: await headers(), query: { disableRefresh: true } });
  if (!session) redirect('/login');
  // Onboarding sends people who already finished it to their home page.
  if (await hasAgreed(session.user.id)) redirect('/onboarding');

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 md:py-16">
      <div className="flex items-center justify-between gap-4"><Logo showText /><SignOutButton /></div>
      <h1 className="mt-10 text-h1 text-notion-ink">Before you go on</h1>
      <p className="mb-6 mt-2 text-body-md text-notion-ink-secondary">Please read how Eventra works and what happens with your data.</p>
      <AgreeForm />
    </main>
  );
}
