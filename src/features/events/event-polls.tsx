'use client';

import { useCallback, useEffect, useState } from 'react';
import { createEventPoll, deleteEventPoll, getEventPolls, toggleEventPoll, voteEventPoll, type EventPoll } from '@/app/actions/event-engagement';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/core/utils/utils';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';

export function EventPolls({ eventId, canManage }: { eventId: string; canManage: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [polls, setPolls] = useState<EventPoll[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [options, setOptions] = useState(['', '']);

  const load = useCallback(() => getEventPolls(eventId).then(setPolls), [eventId]);
  useEffect(() => { load(); }, [load]);

  const run = async (action: Promise<{ success: boolean }>, failed: string) => {
    const result = await action.catch(() => ({ success: false }));
    if (!result.success) toast({ title: failed, variant: 'destructive' });
    await load();
    return result.success;
  };

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const question = String(new FormData(e.currentTarget).get('question'));
    if (await run(createEventPoll({ eventId, question, options }), 'The poll was not started')) {
      setCreating(false);
      setOptions(['', '']);
    }
  };

  if (!polls) return <p role="status" className="text-body-sm text-notion-ink-muted">Loading polls</p>;

  return (
    <div className="space-y-4">
      {canManage && !creating && <Button size="sm" variant="outline" onClick={() => setCreating(true)}>New poll</Button>}
      {creating && (
        <form onSubmit={create} className="max-w-lg space-y-3 rounded-xl border border-border bg-card p-5">
          <div className="space-y-1.5">
            <Label htmlFor="question">Question</Label>
            <Input id="question" name="question" required maxLength={300} placeholder="Which session should we repeat?" />
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-body-sm font-medium">Answers</legend>
            {options.map((option, i) => (
              <Input key={i} aria-label={`Answer ${i + 1}`} required={i < 2} maxLength={100} value={option} onChange={(e) => setOptions(options.map((old, j) => (j === i ? e.target.value : old)))} />
            ))}
            {options.length < 10 && <Button type="button" size="sm" variant="ghost" onClick={() => setOptions([...options, ''])}>Add an answer</Button>}
          </fieldset>
          <div className="flex gap-2">
            <Button type="submit" size="sm">Start poll</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
          </div>
        </form>
      )}

      {polls.length === 0 && !creating && <EmptyState title="No polls yet" description={canManage ? 'Ask the room a question and watch the answers come in.' : 'The organizer has not started one.'} />}

      {polls.map((poll) => {
        const total = poll.options.reduce((sum, option) => sum + option.votes, 0);
        const showResults = poll.myVote !== null || !poll.isActive || canManage;
        return (
          <section key={poll.id} className="max-w-lg rounded-xl border border-border bg-card p-5">
            <h3 className="text-title text-notion-ink">{poll.question}</h3>
            <ul className="mt-4 space-y-2">
              {poll.options.map((option, i) => {
                const share = total ? Math.round((option.votes / total) * 100) : 0;
                const mine = poll.myVote === i;
                return (
                  <li key={i}>
                    <button
                      type="button"
                      disabled={!poll.isActive || !user}
                      aria-pressed={mine}
                      onClick={() => run(voteEventPoll({ id: poll.id, optionIndex: i }), 'Your vote was not counted')}
                      className={cn('relative flex min-h-9 w-full items-center justify-between gap-3 overflow-hidden rounded-md border px-3 py-1.5 text-left text-body-sm', mine ? 'border-brand' : 'border-border enabled:hover:border-input')}
                    >
                      {showResults && <span aria-hidden="true" className={cn('absolute inset-y-0 left-0', mine ? 'bg-brand-soft' : 'bg-notion-sunken')} style={{ width: `${share}%` }} />}
                      <span className="relative">{option.label}</span>
                      {showResults && <span className="tabular relative font-mono text-xs text-notion-ink-muted">{share}%</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 text-caption text-notion-ink-muted">
              <span className="mr-auto">{total} {total === 1 ? 'vote' : 'votes'}{poll.isActive ? '' : ', closed'}</span>
              {canManage && (
                <>
                  <Button size="sm" variant="ghost" onClick={() => run(toggleEventPoll(poll.id), 'The poll was not changed')}>{poll.isActive ? 'Close' : 'Open again'}</Button>
                  <Button size="sm" variant="ghost" onClick={() => run(deleteEventPoll(poll.id), 'The poll was not deleted')}>Delete</Button>
                </>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
