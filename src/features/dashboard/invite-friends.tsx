'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { enterReferralCode } from '@/app/actions/referrals';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

export function InviteFriends({ code, canEnterCode }: { code: string; canEnterCode: boolean }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(canEnterCode);
  const [saving, setSaving] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    const result = await enterReferralCode(String(new FormData(e.currentTarget).get('code'))).catch(() => null);
    setSaving(false);
    if (result?.success) {
      setOpen(false);
      toast({ title: 'Code saved', description: 'You both get the points at your first check-in.' });
    } else {
      toast({ title: 'The code was not saved', description: result?.error, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <p className="text-caption text-notion-ink-muted">You and a friend each get 250 points when they check in at their first event.</p>
      <div className="flex h-9 items-center justify-between rounded-md bg-notion-sunken pl-3 pr-1">
        <span className="font-mono text-body-sm text-notion-ink"><span className="sr-only">Your code: </span>{code}</span>
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={copy} aria-label="Copy your code">{copied ? <Check /> : <Copy />}</Button>
      </div>
      {open && (
        <form onSubmit={submit} className="flex gap-2">
          <Input name="code" aria-label="A friend's code" placeholder="A friend's code" required minLength={8} maxLength={8} className="font-mono" />
          <Button type="submit" variant="outline" disabled={saving}>Save</Button>
        </form>
      )}
    </div>
  );
}
