'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { claimWaitlistSpot } from '@/app/actions/registrations';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

export function WaitlistClaimClient({ eventId, expiresAt }: { eventId: string; expiresAt: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [left, setLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  const claim = async () => {
    setBusy(true);
    const result: any = await claimWaitlistSpot(eventId).catch(() => null);
    if (result?.success) {
      router.push(`/tickets?event=${eventId}`);
      return;
    }
    setBusy(false);
    toast({ title: 'You did not get the seat', description: result?.error ?? 'Try again in a moment.', variant: 'destructive' });
  };

  const seconds = Math.floor((left ?? 0) / 1000);
  const clock = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');

  return (
    <div className="mt-6 rounded-xl border border-border bg-card p-6">
      <p className="text-caption text-notion-ink-muted">{left === 0 ? 'The time ran out' : 'We hold it for another'}</p>
      <p className="tabular mt-1 font-poster text-[56px] leading-none text-notion-ink" role="timer">{left === null ? '--:--:--' : clock}</p>
      <Button size="lg" className="mt-6 w-full" onClick={claim} disabled={busy || left === 0}>{busy ? 'Taking the seat' : 'Take the seat'}</Button>
      <p className="mt-3 text-caption text-notion-ink-muted">After that we offer it to the next person in line.</p>
    </div>
  );
}
