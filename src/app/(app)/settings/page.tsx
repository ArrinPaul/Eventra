import type { Metadata } from 'next';
import Link from 'next/link';
import { getPreferences } from '@/app/actions/users';
import { AccountSecurity } from '@/features/auth/account-security';
import { requireAuth } from '@/lib/auth-utils';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import UserPreferencesPanel from '@/features/preferences/user-preferences-panel';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const [preferences, user] = await Promise.all([getPreferences(), requireAuth()]);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Settings" />
      <UserPreferencesPanel initial={preferences} />
      <section className="mt-10">
        <h2 className="mb-3 text-h3 text-notion-ink">Your account</h2>
        <div className="divide-y divide-border rounded-xl border border-border bg-card">
          <Row title="Profile" text="Name, bio and interests"><Link href="/profile">Open</Link></Row>
          <Row title="Your data" text="Download your tickets and events"><Link href="/export">Open</Link></Row>
          <Row title="Terms and privacy" text="What you agreed to, and how we use your data"><Link href="/legal/privacy">Open</Link></Row>
          <AccountSecurity email={user.email} />
        </div>
      </section>
    </div>
  );
}

function Row({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div>
        <p className="text-body-sm font-medium text-notion-ink">{title}</p>
        <p className="text-caption text-notion-ink-muted">{text}</p>
      </div>
      <Button asChild size="sm" variant="outline">{children}</Button>
    </div>
  );
}
