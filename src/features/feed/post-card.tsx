'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { Heart, MessageSquare } from 'lucide-react';
import { deletePost, likePost, updatePost, type PostItem } from '@/app/actions/communities';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ReportButton } from '@/components/shared/report-button';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { CommentSection } from './comment-section';

interface PostCardProps {
  item: PostItem;
  userId?: string;
  /** Name the community, for lists that mix several. */
  showCommunity?: boolean;
  onDeleted: (id: string) => void;
}

export function PostCard({ item: { post, author, community, commentCount }, userId, showCommunity, onDeleted }: PostCardProps) {
  const { toast } = useToast();
  const [content, setContent] = useState(post.content);
  const [draft, setDraft] = useState<string | null>(null);
  const [likes, setLikes] = useState(post.likes);
  const [comments, setComments] = useState(commentCount);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<{ success: boolean }>, failed: string, done: (result: any) => void) => {
    setBusy(true);
    const result = await action().catch(() => null);
    setBusy(false);
    if (result?.success) done(result);
    else toast({ title: failed, variant: 'destructive' });
  };

  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <header className="flex items-center gap-3">
        <Avatar className="h-8 w-8"><AvatarImage src={author.image ?? undefined} alt="" /><AvatarFallback>{author.name?.[0] ?? '?'}</AvatarFallback></Avatar>
        <div className="min-w-0 flex-1">
          <Link href={`/profile/${author.id}`} className="block truncate text-body-sm font-medium text-notion-ink hover:underline">{author.name || 'Member'}</Link>
          <p className="truncate text-xs text-notion-ink-muted">
            {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
            {showCommunity && <> in <Link href={`/community/${community.id}`} className="underline decoration-input underline-offset-2 hover:decoration-notion-ink">{community.name}</Link></>}
          </p>
        </div>
        {userId === author.id && draft === null && (
          <div className="flex">
            <Button size="sm" variant="ghost" onClick={() => setDraft(content)}>Edit</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => deletePost(post.id), 'The post was not deleted', () => onDeleted(post.id))}>Delete</Button>
          </div>
        )}
        {userId && userId !== author.id && <ReportButton kind="post" targetId={post.id} />}
      </header>

      {draft === null ? (
        <p className="mt-3 whitespace-pre-wrap break-words text-body-md text-notion-ink-secondary">{content}</p>
      ) : (
        <div className="mt-3 space-y-2">
          <Textarea aria-label="Edit your post" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000} />
          <div className="flex gap-2">
            <Button size="sm" disabled={busy || !draft.trim()} onClick={() => run(() => updatePost(post.id, draft.trim()), 'The post was not saved', () => { setContent(draft.trim()); setDraft(null); })}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
          </div>
        </div>
      )}
      {post.imageUrl && <Image src={post.imageUrl} alt="" width={960} height={540} className="mt-3 h-auto max-h-[480px] w-full rounded-lg bg-notion-sunken object-contain" />}

      <footer className="-mb-2 -ml-2 mt-2 flex gap-1">
        <Button size="sm" variant="ghost" className="px-2" disabled={busy} onClick={() => run(() => likePost(post.id), 'Your like was not saved', (result) => setLikes(result.likes ?? likes))}>
          <Heart strokeWidth={1.5} /><span className="tabular">{likes}</span><span className="sr-only"> likes. Like or unlike.</span>
        </Button>
        <Button size="sm" variant="ghost" className="px-2" aria-expanded={open} onClick={() => setOpen(!open)}>
          <MessageSquare strokeWidth={1.5} /><span className="tabular">{comments}</span><span className="sr-only"> comments</span>
        </Button>
      </footer>
      {open && <CommentSection postId={post.id} onAdded={() => setComments((n) => n + 1)} />}
    </article>
  );
}
