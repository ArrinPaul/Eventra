'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { joinChallenge } from '@/app/actions/challenges';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

export function JoinChallenge({ id }: { id: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, start] = useTransition();
  const join = () => start(async () => {
    const result = await joinChallenge(id).catch(() => null);
    if (result?.success) router.refresh();
    else toast({ title: 'You could not join this challenge', variant: 'destructive' });
  });
  return <Button size="sm" variant="outline" onClick={join} disabled={busy}>Join</Button>;
}
