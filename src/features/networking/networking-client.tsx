'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { getUserMeetings } from '@/app/actions/meetings';
import { removeConnection, respondToConnectionRequest, sendConnectionRequest, type getNetworkingSnapshot, type NetworkUser } from '@/app/actions/networking';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PeopleToMeet } from '@/features/dashboard/people-to-meet';
import { useToast } from '@/hooks/use-toast';
import { MeetingRequestDialog } from './meeting-request-dialog';
import { MeetingList } from './meeting-list';

interface NetworkingClientProps {
  userId: string;
  snapshot: Awaited<ReturnType<typeof getNetworkingSnapshot>>;
  suggestions: React.ComponentProps<typeof PeopleToMeet>['people'];
  meetings: Awaited<ReturnType<typeof getUserMeetings>>['meetings'];
}

function PersonRow({ person, children }: { person: NetworkUser; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 p-4">
      <Avatar className="h-9 w-9"><AvatarImage src={person.image ?? undefined} alt="" /><AvatarFallback>{person.name?.charAt(0) ?? '?'}</AvatarFallback></Avatar>
      <div className="min-w-0 flex-1">
        <Link href={`/profile/${person.id}`} className="block truncate text-body-sm font-medium text-notion-ink hover:underline">{person.name ?? 'Member'}</Link>
        <p className="truncate text-caption text-notion-ink-muted">{person.bio || person.interests || <span className="capitalize">{person.role}</span>}</p>
      </div>
      <div className="flex shrink-0 gap-1">{children}</div>
    </li>
  );
}

const List = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section>
    <h2 className="mb-3 text-h3 text-notion-ink">{title}</h2>
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">{children}</ul>
  </section>
);

export default function NetworkingClient({ userId, snapshot, suggestions, meetings }: NetworkingClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [busy, start] = useTransition();
  const { acceptedConnections: friends, pendingReceived: received, pendingSent: sent } = snapshot;

  const run = (action: Promise<{ success: boolean; error?: string }>, failed: string) => start(async () => {
    const result = await action.catch(() => ({ success: false, error: undefined }));
    if (!result.success) toast({ title: failed, description: result.error, variant: 'destructive' });
    router.refresh();
  });

  const known = new Set([userId, ...[...friends, ...received, ...sent].map((c) => c.otherUser.id)]);
  const query = search.trim().toLowerCase();
  const people = snapshot.publicUsers.filter((p) => !known.has(p.id) && [p.name, p.interests, p.bio].some((text) => text?.toLowerCase().includes(query)));
  const waitingMeetings = meetings.filter((m) => m.status === 'pending' && m.recipientId === userId).length;

  return (
    <>
      <PageHeader title="Networking" description="Find people, connect and arrange to meet" />
      <Tabs defaultValue="people">
        <TabsList>
          <TabsTrigger value="people">Find people</TabsTrigger>
          <TabsTrigger value="connections">Connections{received.length > 0 && <span className="font-mono text-xs text-brand">{received.length} new</span>}</TabsTrigger>
          <TabsTrigger value="meetings">Meetings{waitingMeetings > 0 && <span className="font-mono text-xs text-brand">{waitingMeetings} new</span>}</TabsTrigger>
        </TabsList>

        <TabsContent value="people" className="space-y-8">
          {suggestions.length > 0 && !query && (
            <section>
              <h2 className="mb-3 text-h3 text-notion-ink">You have something in common</h2>
              <PeopleToMeet people={suggestions} />
            </section>
          )}
          <section>
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-h3 text-notion-ink">Everyone</h2>
              <Input type="search" aria-label="Search people" placeholder="Name or interest" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:w-64" />
            </div>
            {people.length === 0 ? (
              <EmptyState title={query ? 'Nobody matches' : 'Nobody new right now'} description="People choose in their settings whether they can be found." />
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {people.map((person) => (
                  <PersonRow key={person.id} person={person}>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => run(sendConnectionRequest(person.id), 'The request was not sent')}>Connect</Button>
                  </PersonRow>
                ))}
              </ul>
            )}
          </section>
        </TabsContent>

        <TabsContent value="connections" className="space-y-8">
          {friends.length + received.length + sent.length === 0 && <EmptyState title="No connections yet" description="When you connect with someone, they show up here." />}
          {received.length > 0 && (
            <List title="Want to connect">
              {received.map(({ otherUser }) => (
                <PersonRow key={otherUser.id} person={otherUser}>
                  <Button size="sm" disabled={busy} onClick={() => run(respondToConnectionRequest(otherUser.id, true), 'It was not accepted')}>Accept</Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(respondToConnectionRequest(otherUser.id, false), 'It was not declined')}>Decline</Button>
                </PersonRow>
              ))}
            </List>
          )}
          {friends.length > 0 && (
            <List title="Your connections">
              {friends.map(({ otherUser }) => (
                <PersonRow key={otherUser.id} person={otherUser}>
                  <MeetingRequestDialog person={otherUser} />
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(removeConnection(otherUser.id), 'The connection was not removed')}>Remove</Button>
                </PersonRow>
              ))}
            </List>
          )}
          {sent.length > 0 && (
            <List title="Waiting for an answer">
              {sent.map(({ otherUser }) => (
                <PersonRow key={otherUser.id} person={otherUser}>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(removeConnection(otherUser.id), 'The request was not taken back')}>Take back</Button>
                </PersonRow>
              ))}
            </List>
          )}
        </TabsContent>

        <TabsContent value="meetings"><MeetingList userId={userId} meetings={meetings} busy={busy} run={run} /></TabsContent>
      </Tabs>
    </>
  );
}
