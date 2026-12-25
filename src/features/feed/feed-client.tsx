'use client';

import { useState } from 'react';
import { getFeed, type PostItem } from '@/app/actions/communities';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { PostCard } from './post-card';
import { PostComposer } from './post-composer';

interface FeedClientProps {
  userId: string;
  communities: { id: string; name: string }[];
  first: { posts: PostItem[]; hasMore: boolean };
}

export default function FeedClient({ userId, communities, first }: FeedClientProps) {
  const { toast } = useToast();
  const [feed, setFeed] = useState(first);
  const [loading, setLoading] = useState(false);

  const load = async (before?: string) => {
    setLoading(true);
    try {
      const next = await getFeed(before);
      setFeed((old) => (before ? { posts: [...old.posts, ...next.posts], hasMore: next.hasMore } : next));
    } catch {
      toast({ title: 'The posts did not load', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Feed" description="New posts from your communities" />
      {communities.length === 0 ? (
        <EmptyState title="Join a community first" description="Posts from the communities you join show up here." actionLabel="Find communities" actionHref="/community" />
      ) : (
        <div className="space-y-4">
          <PostComposer communities={communities} onPosted={() => load()} />
          {feed.posts.length === 0 && <EmptyState title="No posts yet" description="Write the first one." />}
          {feed.posts.map((item) => (
            <PostCard key={item.post.id} item={item} userId={userId} showCommunity onDeleted={(id) => setFeed((old) => ({ ...old, posts: old.posts.filter((p) => p.post.id !== id) }))} />
          ))}
          {feed.hasMore && <Button variant="outline" className="w-full" disabled={loading} onClick={() => load(new Date(feed.posts.at(-1)!.post.createdAt).toISOString())}>{loading ? 'Loading' : 'Show older posts'}</Button>}
        </div>
      )}
    </div>
  );
}
