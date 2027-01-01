'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { joinCommunity, removeMember, respondToJoinRequest, type CommunityDetail, type CommunityMemberItem, type PostItem } from '@/app/actions/communities';
import { PageHeader } from '@/components/layout/page-header';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { EmptyState } from '@/components/shared/empty-state';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { PostCard } from '@/features/feed/post-card';
import { PostComposer } from '@/features/feed/post-composer';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';

interface CommunityDetailClientProps {
  community: CommunityDetail;
  posts: PostItem[];
  members: CommunityMemberItem[];
  requests: CommunityMemberItem[];
  status: 'member' | 'pending' | 'none';
}

const Member = ({ person }: { person: CommunityMemberItem }) => (
  <Link href={`/profile/${person.id}`} className="flex items-center gap-3 rounded-sm py-1 hover:underline">
    <Avatar className="h-7 w-7"><AvatarImage src={person.image ?? undefined} alt="" /><AvatarFallback className="text-xs">{person.name?.[0] ?? '?'}</AvatarFallback></Avatar>
    <span className="min-w-0 flex-1 truncate text-body-sm text-notion-ink">{person.name || 'Member'}</span>
    {person.role === 'admin' && <span className="text-xs text-notion-ink-muted">Runs it</span>}
  </Link>
);

export function CommunityDetailClient({ community, posts, members, requests, status }: CommunityDetailClientProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const [busy, start] = useTransition();
  const [showAll, setShowAll] = useState(false);
  const runsIt = members.some((person) => person.id === user?.id && person.role === 'admin');
  const locked = community.isPrivate && status !== 'member';

  const run = (action: Promise<{ success: boolean; error?: unknown }>) => start(async () => {
    const result = await action.catch(() => null);
    if (!result?.success) toast({ title: 'That did not work', description: typeof result?.error === 'string' ? result.error : undefined, variant: 'destructive' });
    router.refresh();
  });

  return (
    <>
      <PageHeader title={community.name} description={community.description} back={{ href: '/community', label: 'Communities' }}>
        {status !== 'member' && (
          <Button disabled={busy || status === 'pending'} onClick={() => run(joinCommunity(community.id))}>
            {status === 'pending' ? 'Waiting for approval' : community.isPrivate ? 'Ask to join' : 'Join'}
          </Button>
        )}
        {status === 'pending' && user && <Button variant="ghost" disabled={busy} onClick={() => run(removeMember(community.id, user.id))}>Take back the request</Button>}
        {status === 'member' && !runsIt && user && (
          <ConfirmButton variant="outline" disabled={busy} title={`Leave ${community.name}?`} description={community.isPrivate ? 'To come back you have to ask again.' : 'You can join again at any time.'} action="Leave" onConfirm={() => run(removeMember(community.id, user.id))}>Leave</ConfirmButton>
        )}
      </PageHeader>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="space-y-4">
          {status === 'member' && <PostComposer communities={[community]} onPosted={() => router.refresh()} />}
          {posts.length === 0 && <EmptyState title={locked ? 'Only members can see the posts' : 'No posts yet'} description={status === 'member' ? 'Write the first one.' : undefined} />}
          {posts.map((item) => <PostCard key={item.post.id} item={item} userId={user?.id} onDeleted={() => router.refresh()} />)}
        </div>
        <aside className="space-y-8">
          {requests.length > 0 && (
            <section>
              <h2 className="mb-2 text-title text-notion-ink">Asking to join</h2>
              {requests.map((person) => (
                <div key={person.id} className="py-2">
                  <Member person={person} />
                  <div className="mt-1 flex gap-1 pl-10">
                    <Button size="sm" disabled={busy} onClick={() => run(respondToJoinRequest(community.id, person.id, true))}>Accept</Button>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(respondToJoinRequest(community.id, person.id, false))}>Decline</Button>
                  </div>
                </div>
              ))}
            </section>
          )}
          <section>
            <h2 className="mb-2 text-title text-notion-ink">{community.memberCount} {community.memberCount === 1 ? 'member' : 'members'}</h2>
            {(showAll ? members : members.slice(0, 8)).map((person) => (
              <div key={person.id} className="flex items-center gap-2">
                <div className="min-w-0 flex-1"><Member person={person} /></div>
                {runsIt && person.role !== 'admin' && (
                  <ConfirmButton size="sm" variant="ghost" className="h-7 px-2" disabled={busy} title={`Remove ${person.name ?? 'this member'}?`} description="Their posts stay." action="Remove" onConfirm={() => run(removeMember(community.id, person.id))}>Remove</ConfirmButton>
                )}
              </div>
            ))}
            {members.length > 8 && !showAll && <Button size="sm" variant="ghost" className="-ml-3 mt-1" onClick={() => setShowAll(true)}>Show all</Button>}
          </section>
        </aside>
      </div>
    </>
  );
}
