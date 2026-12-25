'use client';

import { useState } from 'react';
import { deleteMyAccount } from '@/app/actions/account';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { authClient } from '@/lib/auth-client';

/** Password, other devices and deleting the account. */
export function AccountSecurity({ email }: { email: string }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const run = async (request: () => Promise<{ error: unknown }>, done: string) => {
    setBusy(true);
    const { error } = await request().catch((failure: unknown) => ({ error: failure ?? true }));
    toast(error ? { title: 'That did not work', description: 'Please try again in a few minutes.', variant: 'destructive' } : { title: done });
    setBusy(false);
  };

  const remove = async () => {
    setBusy(true);
    const result = await deleteMyAccount().catch(() => ({ success: false, error: 'Please try again.' }));
    if (result.success) return window.location.assign('/');
    toast({ title: 'Your account was not deleted', description: result.error, variant: 'destructive' });
    setBusy(false);
  };

  return (
    <>
      <Row title="Password" text={`We send a link to ${email}`}>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => authClient.requestPasswordReset({ email, redirectTo: '/reset-password' }), 'Check your email')}>Change</Button>
      </Row>
      <Row title="Other devices" text="Stay signed in only here">
        <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => authClient.revokeOtherSessions(), 'Signed out everywhere else')}>Sign them out</Button>
      </Row>
      <Row title="Delete account" text="Removes your personal details for good">
        <ConfirmButton size="sm" variant="outline" disabled={busy} title="Delete your account?" action="Delete it" onConfirm={remove}
          description="Your name, email and profile are removed, and events you run are hidden. This cannot be undone.">Delete</ConfirmButton>
      </Row>
    </>
  );
}

function Row({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div className="min-w-0">
        <p className="text-body-sm font-medium text-notion-ink">{title}</p>
        <p className="break-words text-caption text-notion-ink-muted">{text}</p>
      </div>
      {children}
    </div>
  );
}
