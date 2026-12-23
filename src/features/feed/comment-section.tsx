'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { createComment, getPostComments } from '@/app/actions/communities';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

export function CommentSection({ postId, onAdded }: { postId: string; onAdded: () => void }) {
  const { toast } = useToast();
  const [comments, setComments] = useState<Awaited<ReturnType<typeof getPostComments>> | null>(null);
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(() => getPostComments(postId).then(setComments), [postId]);
  useEffect(() => { load(); }, [load]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const result = await createComment({ postId, content: content.trim() }).catch(() => null);
    setSending(false);
    if (!result?.success) {
      toast({ title: 'The comment was not posted', variant: 'destructive' });
      return;
    }
    setContent('');
    onAdded();
    load();
  };

  return (
    <div className="mt-3 space-y-3 border-t border-border pt-3">
      {!comments ? (
        <p role="status" className="text-caption text-notion-ink-muted">Loading comments</p>
      ) : (
        <ul className="space-y-3">
          {comments.map(({ comment, author }) => (
            <li key={comment.id} className="text-body-sm">
              <span className="font-medium text-notion-ink">{author.name ?? 'Member'}</span>{' '}
              <span className="text-xs text-notion-ink-muted">{formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}</span>
              <p className="whitespace-pre-wrap break-words text-notion-ink-secondary">{comment.content}</p>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={send} className="flex gap-2">
        <Input aria-label="Your comment" placeholder="Write a comment" value={content} onChange={(e) => setContent(e.target.value)} maxLength={1000} />
        <Button type="submit" variant="outline" disabled={sending || !content.trim()}>Post</Button>
      </form>
    </div>
  );
}
