'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { ThumbsUp } from 'lucide-react';
import { createDiscussionMessage, getEventDiscussion, likeDiscussionMessage, markDiscussionMessageAnswered, type DiscussionMessage } from '@/app/actions/event-engagement';
import { EmptyState } from '@/components/shared/empty-state';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';

export function EventDiscussionBoard({ eventId, canManage }: { eventId: string; canManage: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [content, setContent] = useState('');
  const [isQuestion, setIsQuestion] = useState(true);
  const [sending, setSending] = useState(false);
  const [liked, setLiked] = useState<string[]>([]);
  const [messages, setMessages] = useState<DiscussionMessage[] | null>(null);

  const load = useCallback(() => getEventDiscussion(eventId).then(setMessages), [eventId]);
  useEffect(() => { load(); }, [load]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const result = await createDiscussionMessage({ eventId, content: content.trim(), isQuestion }).catch(() => null);
    setSending(false);
    if (!result?.success) {
      toast({ title: 'It was not posted', description: 'Try again in a moment.', variant: 'destructive' });
      return;
    }
    setContent('');
    load();
  };

  const like = async (id: string) => {
    setLiked((old) => [...old, id]);
    await likeDiscussionMessage(id).catch(() => null);
    load();
  };

  return (
    <div className="space-y-5">
      {user && (
        <form onSubmit={send} className="rounded-xl border border-border bg-card p-4">
          <Textarea aria-label="Your message" placeholder="Ask the organizer or other people something" value={content} onChange={(e) => setContent(e.target.value)} maxLength={2000} className="min-h-20 border-0 p-0 focus-visible:ring-0" />
          <div className="mt-3 flex items-center justify-between gap-3">
            <label htmlFor="is-question" className="flex items-center gap-2 text-caption text-notion-ink-secondary">
              <Checkbox id="is-question" checked={isQuestion} onCheckedChange={(on) => setIsQuestion(on === true)} /> This is a question
            </label>
            <Button type="submit" size="sm" disabled={!content.trim() || sending}>Post</Button>
          </div>
        </form>
      )}

      {!messages ? (
        <p role="status" className="text-body-sm text-notion-ink-muted">Loading questions</p>
      ) : messages.length === 0 ? (
        <EmptyState title="No questions yet" description="Be the first to ask." />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {messages.map((msg) => (
            <li key={msg.id} className="flex gap-3 p-4">
              <Avatar className="h-8 w-8">
                <AvatarImage src={msg.author.image ?? undefined} alt="" />
                <AvatarFallback>{msg.author.name?.charAt(0) ?? '?'}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 text-caption text-notion-ink-muted">
                  <span className="font-medium text-notion-ink">{msg.author.name ?? 'Member'}</span>
                  <span>{formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}</span>
                  {msg.isQuestion && <Badge variant={msg.isAnswered ? 'success' : 'secondary'}>{msg.isAnswered ? 'Answered' : 'Question'}</Badge>}
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-body-sm text-notion-ink-secondary">{msg.content}</p>
                <div className="-ml-2 mt-1 flex items-center gap-1">
                  <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => like(msg.id)} disabled={!user || msg.likedByMe || liked.includes(msg.id)}>
                    <ThumbsUp strokeWidth={1.5} /> {msg.likes || 'Helpful'}
                  </Button>
                  {canManage && msg.isQuestion && !msg.isAnswered && (
                    <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => markDiscussionMessageAnswered(msg.id).then(load)}>Mark as answered</Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
