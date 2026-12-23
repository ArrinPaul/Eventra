'use client';

import { useRef, useState, useTransition } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Heart, ImagePlus, Loader2, Lock, MessageSquare, Share2, Users, X } from 'lucide-react';
import { createPost, joinCommunity, likePost, respondToJoinRequest } from '@/app/actions/communities';
import type { CommunityDetail, CommunityMemberItem, getCommunityPosts } from '@/app/actions/communities';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { CommentSection } from '@/features/feed/comment-section';
import { useToast } from '@/hooks/use-toast';
import { useStorage } from '@/lib/storage';

interface CommunityDetailClientProps {
  community: CommunityDetail;
  posts: Awaited<ReturnType<typeof getCommunityPosts>>;
  members: CommunityMemberItem[];
  requests: CommunityMemberItem[];
  status: 'member' | 'pending' | 'none';
}

export function CommunityDetailClient({ community, posts, members, requests, status }: CommunityDetailClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { uploadFile } = useStorage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, startTransition] = useTransition();
  const [content, setContent] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [showAllMembers, setShowAllMembers] = useState(false);

  /** Runs an action, shows its error, and loads the page data again. */
  const run = (action: () => Promise<{ success: boolean; error?: unknown }>, done?: () => void) =>
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) throw new Error(typeof result.error === 'string' ? result.error : undefined);
        done?.();
        router.refresh();
      } catch (err) {
        toast({ title: 'That did not work', description: err instanceof Error ? err.message : undefined, variant: 'destructive' });
      }
    });

  const handlePost = () =>
    run(
      async () => createPost({ content, communityId: community.id, imageUrl: image ? await uploadFile(image) : '' }),
      () => {
        setContent('');
        setImage(null);
      }
    );

  const handleShare = async () => {
    await navigator.clipboard.writeText(window.location.href);
    toast({ title: 'Link copied' });
  };

  const locked = community.isPrivate && status !== 'member';

  return (
    <div className="container space-y-8 py-8">
      <header className="flex flex-col justify-between gap-6 border-b border-border pb-8 md:flex-row md:items-end">
        <div className="space-y-3">
          <Badge variant="secondary">{community.category}</Badge>
          <h1 className="text-4xl font-bold tracking-tight">{community.name}</h1>
          <p className="max-w-2xl text-muted-foreground">{community.description}</p>
          <p className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> {community.memberCount} members</span>
            {community.isPrivate && <span className="flex items-center gap-1.5"><Lock className="h-4 w-4" /> Private</span>}
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={handleShare}><Share2 className="mr-2 h-4 w-4" /> Share</Button>
          {status !== 'member' && (
            <Button disabled={busy || status === 'pending'} onClick={() => run(() => joinCommunity(community.id))}>
              {status === 'pending' ? 'Waiting for approval' : community.isPrivate ? 'Ask to join' : 'Join community'}
            </Button>
          )}
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {status === 'member' && (
            <Card>
              <CardContent className="space-y-3 p-4">
                <Textarea
                  aria-label="New post"
                  placeholder="Share something with the community"
                  maxLength={2000}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
                <div className="flex items-center justify-between gap-3">
                  {image ? (
                    <Button variant="ghost" size="sm" onClick={() => setImage(null)}><X className="mr-2 h-4 w-4" /> {image.name}</Button>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}><ImagePlus className="mr-2 h-4 w-4" /> Add image</Button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      setImage(e.target.files?.[0] ?? null);
                      e.target.value = '';
                    }}
                  />
                  <Button onClick={handlePost} disabled={busy || !content.trim()}>
                    {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Post
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {posts.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
              {locked ? 'Only members can see the posts here.' : 'No posts yet.'}
            </p>
          )}

          {posts.map(({ post, author }) => (
            <Card key={post.id}>
              <CardContent className="space-y-4 p-6">
                <div className="flex items-center gap-3">
                  <Avatar><AvatarImage src={author.image ?? undefined} alt="" /><AvatarFallback>{author.name?.[0] ?? '?'}</AvatarFallback></Avatar>
                  <div>
                    <p className="font-semibold">{author.name || 'Member'}</p>
                    <p className="text-sm text-muted-foreground">{new Date(post.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">{post.content}</p>
                {post.imageUrl && (
                  <div className="relative aspect-video overflow-hidden rounded-xl bg-muted">
                    <Image src={post.imageUrl} alt="" fill className="object-contain" />
                  </div>
                )}
                <div className="flex gap-2 border-t border-border pt-3">
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => likePost(post.id))}>
                    <Heart className="mr-2 h-4 w-4" /> {post.likes}<span className="sr-only"> likes, like this post</span>
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setOpenComments(openComments === post.id ? null : post.id)}>
                    <MessageSquare className="mr-2 h-4 w-4" /> Comments
                  </Button>
                </div>
                {openComments === post.id && <CommentSection postId={post.id} />}
              </CardContent>
            </Card>
          ))}
        </div>

        <aside className="space-y-6">
          {requests.length > 0 && (
            <Card>
              <CardContent className="space-y-4 p-6">
                <h2 className="font-semibold">Asking to join ({requests.length})</h2>
                {requests.map((person) => (
                  <div key={person.id} className="space-y-2">
                    <Member person={person} />
                    <div className="flex gap-2">
                      <Button size="sm" disabled={busy} onClick={() => run(() => respondToJoinRequest(community.id, person.id, true))}>Accept</Button>
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => respondToJoinRequest(community.id, person.id, false))}>Decline</Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          {members.length > 0 && (
            <Card>
              <CardContent className="space-y-4 p-6">
                <h2 className="font-semibold">Members</h2>
                {(showAllMembers ? members : members.slice(0, 5)).map((person) => <Member key={person.id} person={person} />)}
                {members.length > 5 && !showAllMembers && (
                  <Button variant="ghost" className="w-full" onClick={() => setShowAllMembers(true)}>Show all {members.length}</Button>
                )}
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

function Member({ person }: { person: CommunityMemberItem }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar className="h-8 w-8"><AvatarImage src={person.image ?? undefined} alt="" /><AvatarFallback>{person.name?.[0] ?? '?'}</AvatarFallback></Avatar>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{person.name || 'Member'}</span>
      {person.role === 'admin' && <Badge variant="outline">Admin</Badge>}
    </div>
  );
}
