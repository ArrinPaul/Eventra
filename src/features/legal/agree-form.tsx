'use client';

import { useState } from 'react';
import Link from 'next/link';
import { agreeToTerms } from '@/app/actions/account';
import { Button } from '@/components/ui/button';
import { TERMS_VERSION } from '@/lib/legal';

const link = 'font-medium text-notion-ink underline underline-offset-4';

export function AgreeForm() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await agreeToTerms(TERMS_VERSION).catch(() => ({ success: false, error: 'That did not work. Please try again.' }));
    // A full page load, so the server looks at the new agreement.
    if (result.success) return window.location.assign('/onboarding');
    setProblem(result.error);
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border border-border bg-card p-5">
      <Check name="age">I am 18 or older</Check>
      <Check name="terms">
        I agree to the <Link href="/legal/terms" target="_blank" className={link}>terms</Link> and the <Link href="/legal/rules" target="_blank" className={link}>rules</Link>, and to the use of my data as described in the <Link href="/legal/privacy" target="_blank" className={link}>privacy policy</Link>
      </Check>
      {problem && <p role="alert" className="text-body-sm text-destructive">{problem}</p>}
      <Button type="submit" disabled={busy} className="h-11 w-full">{busy ? 'One moment' : 'Agree and go on'}</Button>
    </form>
  );
}

const Check = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <label className="flex gap-3 text-body-md"><input type="checkbox" name={name} required className="mt-1 h-5 w-5 shrink-0 accent-primary" /><span>{children}</span></label>
);
