'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { quickConnect } from '@/app/actions/networking';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

interface Person { userId: string; name: string; image?: string | null; role?: string | null; conversationStarter: string }

export function PeopleToMeet({ people }: { people: Person[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  const connect = async (person: Person) => {
    setBusy(person.userId);
    const result = await quickConnect(person.userId, person.conversationStarter).catch(() => null);
    setBusy(null);
    if (!result?.success) {
      toast({ title: 'The request was not sent', variant: 'destructive' });
      return;
    }
    toast({ title: 'Request sent', description: `${person.name} got your message.` });
    if ('roomId' in result && result.roomId) router.push(`/chat?room=${result.roomId}`);
  };

  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {people.map((person) => (
        <li key={person.userId} className="flex items-center gap-3 p-4">
          <Avatar className="h-9 w-9">
            <AvatarImage src={person.image ?? undefined} alt="" />
            <AvatarFallback>{person.name?.charAt(0)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-body-sm font-medium text-notion-ink">
              <Link href={`/profile/${person.userId}`} className="hover:underline">{person.name}</Link>
              {person.role && <span className="font-normal capitalize text-notion-ink-muted">, {person.role}</span>}
            </p>
            <p className="line-clamp-2 text-caption text-notion-ink-muted">Sends: {person.conversationStarter}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => connect(person)} disabled={busy === person.userId}>Say hi</Button>
        </li>
      ))}
    </ul>
  );
}
