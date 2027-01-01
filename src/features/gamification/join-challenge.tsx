'use client';

import { useTransition } from 'react';
import { useRefresh } from '@/hooks/use-refresh';
import { joinChallenge } from '@/app/actions/challenges';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

export function JoinChallenge({ id }: { id: string }) {
  const refresh = useRefresh();
  const { toast } = useToast();
  const [busy, start] = useTransition();
  const join = () => start(async () => {
    const result = await joinChallenge(id).catch(() => null);
    if (result?.success) refresh();
    else toast({ title: 'You could not join this challenge', variant: 'destructive' });
  });
  return <Button size="sm" variant="outline" onClick={join} disabled={busy}>Join</Button>;
}
